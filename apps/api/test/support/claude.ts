import { createHash, randomBytes, randomInt } from "node:crypto";
import type { LightMyRequestResponse } from "fastify";
import { expect } from "vitest";
import type { ApiConfig } from "../../src/config.ts";
import { testConfig, type Caller } from "./harness.ts";

// Acts as Claude does when a Member connects it (RP-1331): registers, sends the Member's browser
// to Rabaed, and exchanges what comes back. The Member's browser is a signed-in `Caller`.

/** The one callback the hosted Claude apps use (claude.com/docs/connectors/building/authentication). */
export const CLAUDE_CALLBACK = "https://claude.ai/api/mcp/auth_callback";
export const MCP_URL = "https://api.rabaed.test/mcp";
/** The tests' api with the Claude Connection switched on. */
export const claudeConfig: ApiConfig = { ...testConfig, claudeConnection: { mcpUrl: MCP_URL, allowPageUrl: `${testConfig.webUrl}/allow-claude` } };

/** A visitor of their own, so no test spends another's limit (the limits count per address). */
export const newAddress = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

export interface Visitors {
  visitor(address: string): Caller;
}

/** A PKCE pair, as a client makes it: the challenge is the S256 of the verifier. */
export function pkce() {
  const verifier = randomBytes(32).toString("base64url");
  return { verifier, challenge: createHash("sha256").update(verifier).digest("base64url") };
}

/** `params` as a form body or query; an undefined value is left out. */
const form = (params: Record<string, string | undefined>) =>
  new URLSearchParams(Object.entries(params).filter((entry): entry is [string, string] => entry[1] !== undefined)).toString();

export interface TokenPair {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token: string;
}

export function claude(api: Visitors, address = newAddress()) {
  const visitor = api.visitor(address);
  const register = (body: unknown = { redirect_uris: [CLAUDE_CALLBACK], client_name: "Claude" }) => visitor.post("/oauth/register", body);

  /** A registered client's id. */
  const clientId = async (): Promise<string> => {
    const res = await register();
    expect(res.statusCode, res.body).toBe(201);
    return (res.json() as { client_id: string }).client_id;
  };

  /** Sends the browser to Rabaed; `overrides` replace (or, undefined, leave out) what Claude sends. */
  const authorize = (client: string, challenge: string, overrides: Record<string, string | undefined> = {}) =>
    visitor.get(
      `/oauth/authorize?${form({
        response_type: "code",
        client_id: client,
        redirect_uri: CLAUDE_CALLBACK,
        code_challenge: challenge,
        code_challenge_method: "S256",
        state: "claude-state",
        resource: MCP_URL,
        ...overrides,
      })}`,
    );

  const token = (params: Record<string, string | undefined>): Promise<LightMyRequestResponse> =>
    visitor.postRaw("/oauth/token", form(params), "application/x-www-form-urlencoded");

  const exchange = (client: string, code: string, verifier: string, overrides: Record<string, string | undefined> = {}) =>
    token({ grant_type: "authorization_code", client_id: client, code, code_verifier: verifier, redirect_uri: CLAUDE_CALLBACK, resource: MCP_URL, ...overrides });

  const refresh = (client: string, refreshToken: string, overrides: Record<string, string | undefined> = {}) =>
    token({ grant_type: "refresh_token", client_id: client, refresh_token: refreshToken, resource: MCP_URL, ...overrides });

  /** A request waiting for the Member's answer: the client, its verifier, and the request the Allow page opens with. */
  const ask = async () => {
    const client = await clientId();
    const { verifier, challenge } = pkce();
    const request = pendingRequestOf(await authorize(client, challenge));
    return { client, verifier, request };
  };

  /** `member` allows a fresh request; returns the code Claude gets, not yet exchanged. */
  const allowedBy = async (member: Caller) => {
    const asked = await ask();
    const back = await answer(member, asked.request, "allow");
    return { ...asked, code: back.searchParams.get("code")! };
  };

  /** `member` connects Claude; returns the client and its tokens. */
  const connectedBy = async (member: Caller) => {
    const { client, code, verifier } = await allowedBy(member);
    const res = await exchange(client, code, verifier);
    expect(res.statusCode, res.body).toBe(200);
    return { client, code, verifier, tokens: res.json() as TokenPair };
  };

  return { register, clientId, authorize, token, exchange, refresh, ask, allowedBy, connectedBy };
}

/** The pending request in the Allow page's address, from its fragment (so no log holds it). */
export function pendingRequestOf(res: LightMyRequestResponse): string {
  expect(res.statusCode, res.body).toBe(303);
  const page = new URL(res.headers.location!);
  expect(page.origin + page.pathname).toBe(`${testConfig.webUrl}/allow-claude`);
  expect(page.search).toBe("");
  const request = new URLSearchParams(page.hash.slice(1)).get("request");
  expect(request).toBeTruthy();
  return request!;
}

/** `member` opens the Allow page and answers; returns the address their browser goes back to. */
export async function answer(member: Caller, request: string, how: "allow" | "refuse"): Promise<URL> {
  const opened = await member.post("/v1/claude-connection/request", { request });
  expect(opened.statusCode, opened.body).toBe(200);
  const { confirmation } = opened.json() as { confirmation: string };
  const res = await member.post(`/v1/claude-connection/${how}`, { request, confirmation });
  expect(res.statusCode, res.body).toBe(200);
  return new URL((res.json() as { redirectTo: string }).redirectTo);
}
