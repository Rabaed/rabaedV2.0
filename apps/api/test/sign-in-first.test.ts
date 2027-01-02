// Seam 1: every api route that isn't public on purpose refuses a caller who isn't
// signed in with 401 `not_signed_in` (RP-452). The refusal happens in onRequest: before
// the body is parsed (so malformed JSON, an unsupported content type or an oversized
// body still get 401, not 400, 415 or 413) and before the query and path params are
// validated (so a stranger never learns a route's schema). An unknown url stays 404.
// The test lists the routes from the app itself, so a new route is covered the day it
// is added; one meant to be public goes in `PUBLIC` with its reason. Claude's access token is
// no session: the same walk, with a working one, gets the same 401 (RP-1331, ADR 0032).
import { createDb } from "@rabaed/db";
import { testDatabaseUrls } from "@rabaed/db/test-support";
import type { RouteOptions } from "fastify";
import { afterAll, describe, expect, it } from "vitest";
import { buildApp, SESSION_COOKIE } from "../src/app.ts";
import { resolveClaudeToken } from "../src/claude/tokens.ts";
import { claude, claudeConfig, MCP_URL } from "./support/claude.ts";
import { createTestApi } from "./support/harness.ts";

/** The routes anyone may call, by "METHOD /url", each with why. HEAD follows its GET. */
const PUBLIC: Record<string, string> = {
  "GET /health": "the load balancer and ECS ask it; it says only whether the database answers",
  "GET /internal/cron/outbox":
    "Vercel Cron has no session: the route answers 401 itself, in onRequest, to every call without the CRON_SECRET bearer (RP-1039)",
  "POST /v1/session": "sign-in: the caller has no session yet",
  "DELETE /v1/session": "sign-out: ends whatever session the browser has, and is a no-op without one",
  "POST /v1/invitations/accept": "an invited Member sets a password and signs in; the invitation token is the credential",
  "POST /v1/password-resets": "a Member who forgot their password asks for a link; the same answer for any email, limited per email and visitor (RP-1058)",
  "POST /v1/password-resets/complete": "a Member sets a new password from the emailed link; the link's token is the credential (RP-1058)",
  "POST /v1/verification/link":
    "anyone holding a Documental Record checks it by its QR's link (RP-157); it shows only what the record's first page prints",
  "POST /v1/verification/code":
    "anyone holding a Documental Record checks it by its Verification Code with its Document Number, limited per visitor (RP-157)",
  "GET /.well-known/oauth-protected-resource/mcp": "Claude reads where to sign in before it has a token (RFC 9728, RP-1331); it names only Rabaed's own addresses",
  "GET /.well-known/oauth-protected-resource": "the same document, at the other address Claude looks for it (RP-1331)",
  "GET /.well-known/oauth-authorization-server": "Claude reads how to sign in before it has a token (RFC 8414, RP-1331); it names only Rabaed's own addresses",
  "POST /oauth/register": "Claude registers before any Member is known (RFC 7591, RP-1331); for Claude's callback only, limited per visitor, and nothing it sends is kept",
  "GET /oauth/authorize":
    "the Member's browser arrives from Claude, on the api's address, which has no session (RP-1331); it only leads to web's Allow page, where the Member signs in, or back to Claude's callback; limited per visitor",
  "POST /oauth/token": "Claude exchanges a code or refresh token, which is the credential (RP-1331)",
};

const db = createDb(testDatabaseUrls().app, { max: 2 });
const routes: { method: string; url: string; isPublic: boolean }[] = [];
const app = await buildApp({
  db,
  config: claudeConfig,
  logger: false,
  onRoute: (route: RouteOptions) => {
    for (const method of [route.method].flat()) {
      routes.push({ method, url: route.url, isPublic: route.config?.public === true });
    }
  },
});
await app.ready();
afterAll(async () => {
  await app.close();
  await db.destroy();
});

const key = (method: string, url: string) => `${method === "HEAD" ? "GET" : method} ${url}`;
const guarded = routes.filter((r) => !(key(r.method, r.url) in PUBLIC));

/** The route's url with junk in every path param and wildcard, and a query no schema accepts. */
const junkUrl = (url: string) => `${url.replace(/:[A-Za-z0-9_]+(\([^)]*\))?/g, "junk").replace(/\*/g, "junk")}?reason=&page=junk&limit=-1`;

/**
 * The bodies sent to every route that takes one: JSON no schema accepts, JSON that
 * doesn't parse (400 if parsed), and a content type the api has no parser for (415 if
 * parsed). The 401 comes before parsing, so each must get it.
 */
const junkBodies = [
  { payload: "[1, 2, 3]", headers: { "content-type": "application/json" } },
  { payload: '{"not json', headers: { "content-type": "application/json" } },
  { payload: "<junk/>", headers: { "content-type": "application/xml" } },
];

/** Each guarded route called with junk; returns "METHOD url -> status body" for every answer that isn't the 401. */
async function refusals(cookies: Record<string, string>, headers: Record<string, string> = {}): Promise<string[]> {
  const wrong: string[] = [];
  for (const { method, url } of guarded) {
    for (const body of method === "GET" || method === "HEAD" ? [{ headers: {} }] : junkBodies) {
      const res = await app.inject({ method: method as "GET", url: junkUrl(url), cookies, ...body, headers: { ...headers, ...body.headers } });
      const expected = method === "HEAD" ? "" : JSON.stringify({ error: "not_signed_in" });
      if (res.statusCode !== 401 || res.body !== expected) wrong.push(`${method} ${url} ${JSON.stringify(body)} -> ${res.statusCode} ${res.body.slice(0, 120)}`);
    }
  }
  return wrong;
}

describe("a caller who isn't signed in", () => {
  it("finds the api's routes, the public ones among them", () => {
    expect(guarded.length).toBeGreaterThan(50);
    for (const name of Object.keys(PUBLIC)) {
      expect(routes.some((r) => key(r.method, r.url) === name), `PUBLIC lists ${name}, which the api doesn't have`).toBe(true);
    }
  });

  it("is marked public in the app exactly where PUBLIC says", () => {
    const marked = [...new Set(routes.filter((r) => r.isPublic).map((r) => key(r.method, r.url)))].sort();
    expect(marked).toEqual(Object.keys(PUBLIC).sort());
  });

  it("gets 404 for a url the api doesn't have, whatever the body", async () => {
    const res = await app.inject({ method: "POST", url: "/v1/no-such-route", payload: '{"not json', headers: { "content-type": "application/json" } });
    expect([res.statusCode, res.body]).toEqual([404, JSON.stringify({ error: "not_found" })]);
  });

  it("gets 401, not 413, for a body over the size limit", async () => {
    const post = guarded.find((r) => r.method === "POST")!;
    const res = await app.inject({
      method: "POST",
      url: junkUrl(post.url),
      payload: JSON.stringify({ junk: "x".repeat(2 * 1024 * 1024) }),
      headers: { "content-type": "application/json" },
    });
    expect([res.statusCode, res.body]).toEqual([401, JSON.stringify({ error: "not_signed_in" })]);
  });

  it("gets 401 not_signed_in from every other route, whatever the body, query or path", async () => {
    expect(await refusals({})).toEqual([]);
  });

  it("gets the same 401 with a session cookie that isn't a session", async () => {
    expect(await refusals({ [SESSION_COOKIE]: "not-a-session-token" })).toEqual([]);
  });

  it("gets the same 401 with Claude's working access token, as a bearer or in the session's cookie (RP-1331)", async () => {
    const api = await createTestApi({ config: claudeConfig });
    try {
      const { caller } = await api.authorizedPerson();
      const { access_token: token } = (await claude(api).connectedBy(caller)).tokens;
      expect(await refusals({}, { authorization: `Bearer ${token}` })).toEqual([]); // not hidden-from: a list of routes that let the token in, none
      expect(await refusals({ [SESSION_COOKIE]: token })).toEqual([]); // not hidden-from: a list of routes that let the token in, none
      // It was working all along.
      expect(await resolveClaudeToken(db, token, MCP_URL, new Date())).not.toBeNull();
    } finally {
      await api.close();
    }
  });
});
