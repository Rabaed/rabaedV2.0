// Seam 1: a Member allows Claude, and Claude gets its token (RP-1331; spec RP-1328 "Sign-in
// (OAuth)"; ADR 0032). The tests act as Claude (support/claude.ts) and as the Member's browser.
import { Writable } from "node:stream";
import { createDb } from "@rabaed/db";
import { testDatabaseUrls } from "@rabaed/db/test-support";
import { sql } from "kysely";
import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.ts";
import { resolveClaudeToken } from "../src/claude/tokens.ts";
import { answer, claude, CLAUDE_CALLBACK, claudeConfig, MCP_URL, newAddress, pendingRequestOf, pkce, type TokenPair } from "./support/claude.ts";
import { createTestApi, testConfig, type Caller } from "./support/harness.ts";

const api = await createTestApi({ config: claudeConfig });
const db = createDb(testDatabaseUrls().app, { max: 2 });
const migrator = createDb(testDatabaseUrls().migrator, { max: 1 });
afterAll(async () => {
  await api.close();
  await Promise.all([db.destroy(), migrator.destroy()]);
});

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** Who an access token reads as, at the MCP address; null when it is refused. */
const readsAs = async (token: string, mcpUrl = MCP_URL) => (await resolveClaudeToken(db, token, mcpUrl, api.now()))?.memberId ?? null;

describe("a Member allows Claude", () => {
  it("gives Claude a working token pair for that Member, with no Company approval", async () => {
    const { caller: boss } = await api.authorizedPerson();
    const { member, caller } = await api.member(boss);
    const app = claude(api);
    const { client, verifier, request } = await app.ask();

    const opened = await caller.post("/v1/claude-connection/request", { request });
    expect(opened.json()).toEqual({
      member: { fullName: { en: "Test Member", ar: "عضو الاختبار" }, email: member.email },
      company: { legalName: { en: "Test Constructions", ar: "إنشاءات الاختبار" } }, // not hidden-from: the Member's own Company, on their own Allow page
      confirmation: expect.any(String),
    });

    const back = await answer(caller, request, "allow");
    expect(back.origin + back.pathname).toBe(CLAUDE_CALLBACK);
    expect(back.searchParams.get("state")).toBe("claude-state");

    const res = await app.exchange(client, back.searchParams.get("code")!, verifier);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.json()).toEqual({ access_token: expect.any(String), token_type: "Bearer", expires_in: 3600, refresh_token: expect.any(String) });
    expect(await readsAs(res.json().access_token)).toBe(member.id);
  });
});

/** A signed-in Member of a Company of their own. */
const aMember = async () => {
  const { company, caller } = await api.authorizedPerson();
  return { id: company.authorizedPerson.id, caller };
};
/** Runs `fn` while the Member is deactivated; active again after it, as the harness's `later` signs everyone in. */
async function whileDeactivated(memberId: string, fn: () => Promise<void>) {
  const set = (status: string) => sql`update member set status = ${status} where id = ${memberId}::uuid`.execute(migrator);
  await set("deactivated");
  try {
    await fn();
  } finally {
    await set("active");
  }
}
const connectionsOf = async (memberId: string) =>
  (await sql<{ end_reason: string | null }>`select end_reason from claude_connection where member_id = ${memberId}::uuid order by connected_at, id`.execute(migrator)).rows.map((r) => r.end_reason);
const pairOf = (res: { json(): unknown }) => res.json() as TokenPair;
const refusedWith = (res: { statusCode: number; json(): unknown }, error: string, status = 400) =>
  expect({ status: res.statusCode, body: res.json() }).toEqual({ status, body: { error } });

describe("a Member refuses", () => {
  it("returns Claude a refusal with its state, and makes no connection and no code", async () => {
    const { id, caller } = await aMember();
    const { request } = await claude(api).ask();
    const back = await answer(caller, request, "refuse");
    expect(back.href).toBe(`${CLAUDE_CALLBACK}?error=access_denied&state=claude-state`);
    expect(await connectionsOf(id)).toEqual([]); // not hidden-from: a refusal made no connection; read past RLS, and the tests below read one that was made
    refusedWith(await caller.post("/v1/claude-connection/request", { request }), "invalid_claude_request");
  });
});

describe("the metadata", () => {
  it("names the MCP address and who signs Members in for it (RFC 9728), at the address's own path and at the root", async () => {
    for (const path of ["/.well-known/oauth-protected-resource/mcp", "/.well-known/oauth-protected-resource"]) {
      const res = await api.anonymous().get(path);
      expect(res.statusCode, path).toBe(200);
      expect(res.json(), path).toEqual({
        resource: "https://api.rabaed.test/mcp",
        authorization_servers: ["https://api.rabaed.test"],
        bearer_methods_supported: ["header"],
      });
    }
  });

  it("says how to sign in (RFC 8414): a public client, registration, and S256 only", async () => {
    const res = await api.anonymous().get("/.well-known/oauth-authorization-server");
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      issuer: "https://api.rabaed.test",
      authorization_endpoint: "https://api.rabaed.test/oauth/authorize",
      token_endpoint: "https://api.rabaed.test/oauth/token",
      registration_endpoint: "https://api.rabaed.test/oauth/register",
      response_types_supported: ["code"],
      response_modes_supported: ["query"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      token_endpoint_auth_methods_supported: ["none"],
      code_challenge_methods_supported: ["S256"],
    });
  });
});

/** Addresses that are not Claude's callback, the near misses first. */
const OTHER_CALLBACKS = [
  "https://claude.ai/api/mcp/auth_callback/",
  "https://claude.ai/api/mcp/auth_callback?next=https://evil.example",
  "https://claude.ai:8443/api/mcp/auth_callback",
  "https://claude.ai.evil.example/api/mcp/auth_callback",
  "https://CLAUDE.ai/api/mcp/auth_callback",
  "http://claude.ai/api/mcp/auth_callback",
  "http://localhost:3118/callback",
  "http://127.0.0.1/callback",
  "https://evil.example/callback",
];

describe("another callback", () => {
  it("can't be registered, alone or beside Claude's", async () => {
    const app = claude(api);
    for (const other of OTHER_CALLBACKS) {
      refusedWith(await app.register({ redirect_uris: [other] }), "invalid_redirect_uri");
      refusedWith(await app.register({ redirect_uris: [CLAUDE_CALLBACK, other] }), "invalid_redirect_uri");
    }
    for (const body of [{}, { redirect_uris: [] }, { redirect_uris: CLAUDE_CALLBACK }, []]) {
      refusedWith(await app.register(body), "invalid_redirect_uri");
    }
  });

  it("gets nothing at the request: the browser goes to Rabaed's own page, with no request to allow", async () => {
    const app = claude(api);
    const client = await app.clientId();
    const { challenge } = pkce();
    for (const other of [...OTHER_CALLBACKS, undefined]) {
      const res = await app.authorize(client, challenge, { redirect_uri: other });
      expect([res.statusCode, res.headers.location], other).toEqual([303, `${testConfig.webUrl}/allow-claude`]);
    }
  });

  it("is refused at the exchange too, and the code still works for Claude's", async () => {
    const app = claude(api);
    const { client, code, verifier } = await app.allowedBy((await aMember()).caller);
    refusedWith(await app.exchange(client, code, verifier, { redirect_uri: "http://localhost:3118/callback" }), "invalid_grant");
    expect((await app.exchange(client, code, verifier)).statusCode).toBe(200);
  });
});

describe("a request Rabaed can't accept", () => {
  it("goes to Rabaed's own page, never back to the caller, when the client isn't registered", async () => {
    for (const client of ["not-a-client", "00000000-0000-4000-8000-000000000000", ""]) {
      const res = await claude(api).authorize(client, pkce().challenge);
      expect([res.statusCode, res.headers.location], client).toEqual([303, `${testConfig.webUrl}/allow-claude`]);
    }
  });

  it.each<[string, Record<string, string | undefined>, string]>([
    ["has no PKCE", { code_challenge: undefined, code_challenge_method: undefined }, "invalid_request"],
    ["has a plain PKCE", { code_challenge_method: "plain" }, "invalid_request"],
    ["leaves the PKCE method out, which means plain", { code_challenge_method: undefined }, "invalid_request"],
    ["has a challenge that is no SHA-256", { code_challenge: "short" }, "invalid_request"],
    ["asks for a token instead of a code", { response_type: "token" }, "unsupported_response_type"],
    ["names no address", { resource: undefined }, "invalid_target"],
    ["names another address", { resource: "https://other.example/mcp" }, "invalid_target"],
    ["names another path of this address", { resource: "https://api.rabaed.test/v1" }, "invalid_target"],
  ])("goes back to Claude with the reason when it %s", async (_name, overrides, error) => {
    const app = claude(api);
    const res = await app.authorize(await app.clientId(), pkce().challenge, overrides);
    expect([res.statusCode, res.headers.location]).toEqual([303, `${CLAUDE_CALLBACK}?error=${error}&state=claude-state`]);
  });
});

describe("a HEAD of the request's address", () => {
  it("is no request: it would leave one waiting and spend the visitor's limit", async () => {
    const res = await api.anonymous().request("HEAD", "/oauth/authorize");
    expect(res.statusCode).toBe(404);
  });
});

describe("who can answer a request", () => {
  it("is nobody signed out", async () => {
    const { request } = await claude(api).ask();
    for (const path of ["request", "allow", "refuse"]) {
      refusedWith(await api.anonymous().post(`/v1/claude-connection/${path}`, { request, confirmation: "x" }), "not_signed_in", 401);
    }
  });

  it("is only the Member the page named, from that page: another site, which can't read the page, can't press Allow", async () => {
    const shown = await aMember();
    const other = await aMember();
    const { request } = await claude(api).ask();
    const { confirmation } = (await shown.caller.post("/v1/claude-connection/request", { request })).json() as { confirmation: string };
    for (const how of ["allow", "refuse"]) {
      // Without what the page was given: the body another site could guess at.
      refusedWith(await shown.caller.post(`/v1/claude-connection/${how}`, { request, confirmation: "guessed" }), "invalid_claude_request");
      // The browser signed in as someone else since the page was shown.
      refusedWith(await other.caller.post(`/v1/claude-connection/${how}`, { request, confirmation }), "invalid_claude_request");
      // A form on another site can send these types without asking; neither is read.
      for (const type of ["application/x-www-form-urlencoded", "text/plain"]) {
        const form = await shown.caller.postRaw(`/v1/claude-connection/${how}`, JSON.stringify({ request, confirmation }), type);
        expect([400, 415], `${how} ${type}`).toContain(form.statusCode);
      }
    }
    // None of it used the request up.
    expect((await shown.caller.post("/v1/claude-connection/allow", { request, confirmation })).statusCode).toBe(200);
  });

  it("is the last Member to open it, after \"Not you?\"", async () => {
    const first = await aMember();
    const second = await aMember();
    const app = claude(api);
    const { client, verifier, request } = await app.ask();
    const { confirmation } = (await first.caller.post("/v1/claude-connection/request", { request })).json() as { confirmation: string };
    const back = await answer(second.caller, request, "allow");
    refusedWith(await first.caller.post("/v1/claude-connection/allow", { request, confirmation }), "invalid_claude_request");
    const { access_token } = pairOf(await app.exchange(client, back.searchParams.get("code")!, verifier));
    expect(await readsAs(access_token)).toBe(second.id);
  });

  it("is nobody once it is answered, expired or made up, and the answer says only that", async () => {
    const { caller } = await aMember();
    const app = claude(api);
    const answered = await app.ask();
    await answer(caller, answered.request, "allow");
    const expired = await app.ask();
    const { confirmation } = (await caller.post("/v1/claude-connection/request", { request: expired.request })).json() as { confirmation: string };
    await api.later(16 * MINUTE);
    for (const request of [answered.request, expired.request, "made-up"]) {
      refusedWith(await caller.post("/v1/claude-connection/request", { request }), "invalid_claude_request");
      refusedWith(await caller.post("/v1/claude-connection/allow", { request, confirmation }), "invalid_claude_request");
    }
  });
});

describe("a code", () => {
  it("works once: used again it is refused and ends the connection it gave", async () => {
    const { id, caller } = await aMember();
    const app = claude(api);
    const { client, code, verifier, tokens } = await app.connectedBy(caller);
    refusedWith(await app.exchange(client, code, verifier), "invalid_grant");
    expect(await readsAs(tokens.access_token)).toBeNull();
    refusedWith(await app.refresh(client, tokens.refresh_token), "invalid_grant");
    expect(await connectionsOf(id)).toEqual(["code_reused"]);
  });

  it("is refused for another client, verifier or address, and still works for the one it was made for", async () => {
    const { id, caller } = await aMember();
    const app = claude(api);
    const { client, code, verifier } = await app.allowedBy(caller);
    refusedWith(await app.exchange(await app.clientId(), code, verifier), "invalid_grant");
    refusedWith(await app.exchange(client, code, pkce().verifier), "invalid_grant");
    refusedWith(await app.exchange(client, code, verifier, { resource: "https://other.example/mcp" }), "invalid_target");
    refusedWith(await app.exchange("00000000-0000-4000-8000-000000000000", code, verifier), "invalid_client", 401);
    refusedWith(await app.exchange("not-a-client", code, verifier), "invalid_client", 401);
    refusedWith(await app.exchange(client, "made-up", verifier), "invalid_grant");
    expect(await readsAs(pairOf(await app.exchange(client, code, verifier)).access_token)).toBe(id);
  });

  it("needs no callback named again (OAuth 2.1): there is only one", async () => {
    const app = claude(api);
    const { client, code, verifier } = await app.allowedBy((await aMember()).caller);
    expect((await app.exchange(client, code, verifier, { redirect_uri: undefined })).statusCode).toBe(200);
  });

  it("expires after 5 minutes", async () => {
    const app = claude(api);
    const { client, code, verifier } = await app.allowedBy((await aMember()).caller);
    await api.later(5 * MINUTE + 1000);
    refusedWith(await app.exchange(client, code, verifier), "invalid_grant");
  });

  it("is refused once its Member is no longer active", async () => {
    const { id, caller } = await aMember();
    const app = claude(api);
    const { client, code, verifier } = await app.allowedBy(caller);
    await whileDeactivated(id, async () => refusedWith(await app.exchange(client, code, verifier), "invalid_grant"));
  });

  it("asks the token route for what OAuth says, in a form", async () => {
    const app = claude(api);
    refusedWith(await app.token({}), "invalid_request");
    refusedWith(await app.token({ grant_type: "client_credentials", client_id: await app.clientId() }), "unsupported_grant_type");
    refusedWith(await app.exchange(await app.clientId(), "a-code", ""), "invalid_request");
    refusedWith(await api.anonymous().postRaw("/oauth/token", "grant_type=refresh_token&grant_type=refresh_token", "application/x-www-form-urlencoded"), "invalid_request");
    refusedWith(await api.anonymous().post("/oauth/token", { grant_type: "refresh_token" }), "invalid_request", 415);
  });
});

describe("an access token", () => {
  it("works for an hour, at the MCP address it was asked for only", async () => {
    const { id, caller } = await aMember();
    const { tokens } = await claude(api).connectedBy(caller);
    expect(await readsAs(tokens.access_token)).toBe(id);
    expect(await readsAs(tokens.access_token, "https://other.example/mcp")).toBeNull();
    expect(await readsAs(tokens.refresh_token)).toBeNull();
    await api.later(59 * MINUTE);
    expect(await readsAs(tokens.access_token)).toBe(id);
    await api.later(2 * MINUTE);
    expect(await readsAs(tokens.access_token)).toBeNull();
  });

  it("stops at once when its Member is no longer active, and so does the refresh", async () => {
    const { id, caller } = await aMember();
    const app = claude(api);
    const { client, tokens } = await app.connectedBy(caller);
    await whileDeactivated(id, async () => {
      expect(await readsAs(tokens.access_token)).toBeNull();
      refusedWith(await app.refresh(client, tokens.refresh_token), "invalid_grant");
    });
  });
});

describe("a refresh token", () => {
  it("is replaced at each use, and the connection keeps working past the access token's hour", async () => {
    const { id, caller } = await aMember();
    const app = claude(api);
    const { client, tokens } = await app.connectedBy(caller);
    let refreshToken = tokens.refresh_token;
    for (let hour = 0; hour < 3; hour++) {
      await api.later(61 * MINUTE);
      const res = await app.refresh(client, refreshToken);
      expect(res.statusCode, res.body).toBe(200);
      const next = pairOf(res);
      expect(next).toEqual({ access_token: expect.any(String), token_type: "Bearer", expires_in: 3600, refresh_token: expect.any(String) });
      expect(next.refresh_token).not.toBe(refreshToken);
      expect(await readsAs(next.access_token)).toBe(id);
      refreshToken = next.refresh_token;
    }
    expect(await connectionsOf(id)).toEqual([null]);
  });

  it("used again after the retry window ends the connection, the newest tokens included", async () => {
    const { id, caller } = await aMember();
    const app = claude(api);
    const { client, tokens } = await app.connectedBy(caller);
    const next = pairOf(await app.refresh(client, tokens.refresh_token));
    await api.later(61_000);
    expect(await readsAs(next.access_token)).toBe(id);
    refusedWith(await app.refresh(client, tokens.refresh_token), "invalid_grant");
    expect(await readsAs(next.access_token)).toBeNull();
    refusedWith(await app.refresh(client, next.refresh_token), "invalid_grant");
    expect(await connectionsOf(id)).toEqual(["refresh_token_reused"]);
  });

  it.each(["first", "second"] as const)("retried at once works, whichever answer Claude kept (the %s)", async (kept) => {
    const { id, caller } = await aMember();
    const app = claude(api);
    const { client, tokens } = await app.connectedBy(caller);
    const [first, second] = (await Promise.all([app.refresh(client, tokens.refresh_token), app.refresh(client, tokens.refresh_token)])).map(pairOf);
    await api.later(61 * MINUTE);
    const used = kept === "first" ? first! : second!;
    const left = kept === "first" ? second! : first!;
    const next = pairOf(await app.refresh(client, used.refresh_token));
    expect(await readsAs(next.access_token)).toBe(id);
    // The pair Claude didn't keep was replaced with it: a copy of it, used later, ends the connection.
    await api.later(61_000);
    refusedWith(await app.refresh(client, left.refresh_token), "invalid_grant");
    expect(await connectionsOf(id)).toEqual(["refresh_token_reused"]);
  });

  it("is refused for another client or address, or as an access token, and still works for its own", async () => {
    const app = claude(api);
    const { client, tokens } = await app.connectedBy((await aMember()).caller);
    refusedWith(await app.refresh(await app.clientId(), tokens.refresh_token), "invalid_grant");
    refusedWith(await app.refresh("00000000-0000-4000-8000-000000000000", tokens.refresh_token), "invalid_client", 401);
    refusedWith(await app.refresh(client, tokens.refresh_token, { resource: "https://other.example/mcp" }), "invalid_target");
    refusedWith(await app.refresh(client, tokens.access_token), "invalid_grant");
    refusedWith(await app.refresh(client, "made-up"), "invalid_grant");
    // Anthropic's docs don't say whether Claude names the address when it refreshes: the token is bound to it anyway.
    expect((await app.refresh(client, tokens.refresh_token, { resource: undefined })).statusCode).toBe(200);
  });
});

describe("registrations", () => {
  const registered = async (id: string) => (await sql`select 1 from claude_client where id = ${id}::uuid`.execute(migrator)).rows.length === 1;

  it("are limited per visitor, and another visitor is not held back", async () => {
    const app = claude(api);
    const statuses = [];
    for (let i = 0; i < 31; i++) statuses.push(...(await Promise.all(Array.from({ length: 10 }, () => app.register()))).map((r) => r.statusCode));
    expect(statuses.filter((s) => s === 201)).toHaveLength(300); // not hidden-from: a count of registrations let in
    expect(statuses.filter((s) => s === 429)).toHaveLength(10); // not hidden-from: a count of registrations refused
    refusedWith(await app.register(), "too_many_attempts", 429);
    expect((await claude(api).register()).statusCode).toBe(201);
  });

  it("limit the requests a visitor can leave waiting too", async () => {
    const app = claude(api);
    const client = await app.clientId();
    for (let i = 0; i < 60; i++) pendingRequestOf(await app.authorize(client, pkce().challenge));
    // Back to Claude, which shows it failed, rather than an error page of the api's.
    const over = await app.authorize(client, pkce().challenge);
    expect([over.statusCode, over.headers.location]).toEqual([303, `${CLAUDE_CALLBACK}?error=temporarily_unavailable&state=claude-state`]);
  });

  it("are deleted a day later when they led to no connection; one with a connection stays", async () => {
    const app = claude(api);
    const unused = await app.clientId();
    const asked = await app.ask();
    const connected = await app.connectedBy((await aMember()).caller);
    await api.later(DAY + 16 * MINUTE);
    const fresh = await app.clientId();
    expect(await Promise.all([unused, asked.client, connected.client, fresh].map(registered))).toEqual([false, false, true, true]);
    expect((await app.refresh(connected.client, connected.tokens.refresh_token)).statusCode).toBe(200);
  });
});

describe("with the setting off", () => {
  it("serves no metadata and refuses every route, a token already given included", async () => {
    const { caller } = await aMember();
    const app = claude(api);
    const { client, tokens } = await app.connectedBy(caller);
    const pending = await app.ask();
    const allowed = await app.allowedBy(caller);
    const off = await createTestApi();
    try {
      const member = off.anonymous();
      member.useSessionToken(caller.sessionToken);
      expect((await member.get("/v1/me")).statusCode).toBe(200);
      const refusing = claude(off);
      for (const res of [
        await member.get("/.well-known/oauth-protected-resource/mcp"),
        await member.get("/.well-known/oauth-protected-resource"),
        await member.get("/.well-known/oauth-authorization-server"),
        await refusing.register(),
        await refusing.authorize(client, pkce().challenge),
        await refusing.refresh(client, tokens.refresh_token),
        await refusing.exchange(allowed.client, allowed.code, allowed.verifier),
        await member.postRaw("/oauth/register", '{"not json', "application/json"),
        await member.postRaw("/oauth/token", "<junk/>", "application/xml"),
        await member.postRaw("/v1/claude-connection/allow", '{"not json', "application/json"),
        await member.post("/v1/claude-connection/request", { request: pending.request }),
        await member.post("/v1/claude-connection/allow", { request: pending.request, confirmation: "x" }),
        await member.post("/v1/claude-connection/refuse", { request: pending.request, confirmation: "x" }),
      ]) {
        refusedWith(res, "claude_connection_off", 404);
      }
      for (const path of ["/.well-known/oauth-protected-resource/mcp", "/.well-known/oauth-authorization-server", "/oauth/authorize"]) {
        expect((await member.request("HEAD", path)).statusCode, path).toBe(404);
      }
      // Signed out, the Allow page's routes ask for a sign-in first, as every route does.
      refusedWith(await off.anonymous().post("/v1/claude-connection/request", { request: pending.request }), "not_signed_in", 401);
    } finally {
      await off.close();
    }
  });
});

describe("the api's log", () => {
  it("holds no request, confirmation, code, verifier, state or token", async () => {
    const lines: string[] = [];
    const logStream = new Writable({
      write(chunk, _encoding, done) {
        lines.push(String(chunk));
        done();
      },
    });
    const { caller } = await aMember();
    const logged = await buildApp({ db, config: claudeConfig, now: api.now, logStream });
    try {
      const cookies = { rabaed_session: caller.sessionToken! };
      const post = async (url: string, payload: unknown, type = "application/json") =>
        logged.inject({ method: "POST", url, cookies, payload: typeof payload === "string" ? payload : JSON.stringify(payload), headers: { "content-type": type, "x-forwarded-for": newAddress() } });
      const app = claude({
        visitor: () =>
          ({
            get: (url: string) => logged.inject({ method: "GET", url, headers: { "x-forwarded-for": newAddress() } }),
            post,
            postRaw: post,
          }) as unknown as Caller,
      });
      const { client, verifier, request } = await app.ask();
      const { confirmation } = (await post("/v1/claude-connection/request", { request })).json() as { confirmation: string };
      const back = new URL(((await post("/v1/claude-connection/allow", { request, confirmation })).json() as { redirectTo: string }).redirectTo);
      const code = back.searchParams.get("code")!;
      const tokens = pairOf(await app.exchange(client, code, verifier));
      const next = pairOf(await app.refresh(client, tokens.refresh_token));
      refusedWith(await app.exchange(client, code, verifier), "invalid_grant");
      // A failure's own log line: PostgreSQL's detail quotes the row it refused, state and all.
      await sql`alter table claude_authorization add constraint test_refuses check (state <> 'claude-state-refused') not valid`.execute(migrator);
      try {
        expect((await app.authorize(client, pkce().challenge, { state: "claude-state-refused" })).statusCode).toBe(500);
      } finally {
        await sql`alter table claude_authorization drop constraint test_refuses`.execute(migrator);
      }
      expect(lines.join("")).toContain("database error 23514");
      const log = lines.join("");
      for (const path of ["/oauth/register", "/oauth/authorize", "/oauth/token", "/v1/claude-connection/allow"]) expect(log).toContain(path);
      for (const secret of [request, confirmation, code, verifier, "claude-state", ...[tokens, next].flatMap((t) => [t.access_token, t.refresh_token])]) {
        expect(secret.length).toBeGreaterThan(10);
        expect(log).not.toContain(secret); // not hidden-from: secrets kept out of the log; the paths above prove it was written
      }
    } finally {
      await logged.close();
    }
  });
});
