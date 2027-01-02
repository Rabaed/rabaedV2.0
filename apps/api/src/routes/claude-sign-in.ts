import { answerClaudeRequest, answeredClaudeRequest, openClaudeRequest, pendingClaudeRequest } from "@rabaed/domain";
import type { FastifyRequest } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import type { AppContext } from "../app.ts";
import { answerRequest, isClient, openRequest, registerClient, requestConnection } from "../claude/requests.ts";
import { CLAUDE_CALLBACK, MCP_PATH } from "../claude/settings.ts";
import { exchangeCode, refreshTokens, type ClaudeTokens, type TokenRefusal } from "../claude/tokens.ts";
import { HttpError, isUuid } from "../http-error.ts";
import { visitorSha256 } from "../visitor.ts";

/** PKCE (RFC 7636): a verifier, and the base64url SHA-256 of one. */
const codeVerifier = z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/);
const codeChallenge = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
/** Printable ASCII, as RFC 6749 has it. */
const oauthState = z.string().regex(/^[\x20-\x7e]{0,2048}$/);

const pkce = z.object({ code_challenge: codeChallenge, code_challenge_method: z.literal("S256"), state: oauthState.optional() });

const registration = z.object({ redirect_uris: z.array(z.literal(CLAUDE_CALLBACK)).min(1) });

const secret = z.string().min(1).max(200);
const codeGrant = z.object({ client_id: z.string(), code: secret, code_verifier: codeVerifier, redirect_uri: z.string().optional(), resource: z.string().optional() });
const refreshGrant = z.object({ client_id: z.string(), refresh_token: secret, resource: z.string().optional() });

/** Whether `resource` is the MCP address, as URLs compare (an upper-case host is the same one). */
const isMcpUrl = (resource: unknown, mcpUrl: string) =>
  typeof resource === "string" && URL.canParse(resource) && new URL(resource).href === new URL(mcpUrl).href;

/** Claude's callback with `params`; one that is null or undefined is left out. */
function callbackWith(params: Record<string, string | null | undefined>): string {
  const url = new URL(CLAUDE_CALLBACK);
  for (const [name, value] of Object.entries(params)) if (value !== null && value !== undefined) url.searchParams.set(name, value);
  return url.href;
}

/** An OAuth refusal: `{ error }`, in the words of RFC 6749, 7591 and 8707. */
const refusal = (error: string, status = 400) => new HttpError(status, error);

/** A form body; a field given twice is refused (RFC 6749, 3.2). */
function formFields(body: string): Record<string, string> {
  const fields = [...new URLSearchParams(body)];
  if (new Set(fields.map(([name]) => name)).size !== fields.length) throw refusal("invalid_request");
  return Object.fromEntries(fields);
}

// A Member allows Claude, and Claude gets its token (RP-1331; spec RP-1328 "Sign-in (OAuth)"; ADR
// 0032). Claude calls the public routes from Anthropic's cloud. The Member's browser opens
// /oauth/authorize, which sends it to web's Allow page, and that page calls the /v1 routes. No path
// holds a request, code or token, and the api logs method and path only (logging.ts).
export const claudeSignInRoutes =
  (ctx: AppContext): FastifyPluginAsyncZod =>
  async (app) => {
    /** Claude's settings, or the refusal while the setting is off. */
    const settings = () => {
      if (!ctx.config.claudeConnection) throw new HttpError(404, "claude_connection_off");
      return ctx.config.claudeConnection;
    };
    // Off, no route here does anything: refused before a body is parsed (after the api's own 401 on
    // the routes that need a Member).
    app.addHook("onRequest", async (_request, reply) => {
      settings();
      reply.header("cache-control", "no-store");
    });
    const visitor = (request: FastifyRequest) => visitorSha256(request, ctx.config.visitorForwardSecret);

    // Protected resource metadata (RFC 9728): Claude looks under the MCP address's path, then at the root.
    for (const path of [MCP_PATH, ""]) {
      app.get(`/.well-known/oauth-protected-resource${path}`, { config: { public: true } }, async () => {
        const { mcpUrl } = settings();
        return { resource: mcpUrl, authorization_servers: [new URL(mcpUrl).origin], bearer_methods_supported: ["header"] };
      });
    }

    // Authorization server metadata (RFC 8414). It doesn't offer a Client ID Metadata Document:
    // Anthropic's docs don't give the address of Claude's, so Claude registers instead.
    app.get("/.well-known/oauth-authorization-server", { config: { public: true } }, async () => {
      const { origin } = new URL(settings().mcpUrl);
      return {
        issuer: origin,
        authorization_endpoint: `${origin}/oauth/authorize`,
        token_endpoint: `${origin}/oauth/token`,
        registration_endpoint: `${origin}/oauth/register`,
        response_types_supported: ["code"],
        response_modes_supported: ["query"],
        grant_types_supported: ["authorization_code", "refresh_token"],
        token_endpoint_auth_methods_supported: ["none"],
        code_challenge_methods_supported: ["S256"],
      };
    });

    // Dynamic client registration (RFC 7591), always as a public client (no secret). The answer is
    // what Rabaed allows, whatever else was asked, and nothing of the body is kept.
    app.post("/oauth/register", { config: { public: true } }, async (request, reply) => {
      if (!registration.safeParse(request.body).success) throw refusal("invalid_redirect_uri");
      const clientId = await registerClient(ctx.db, visitor(request), ctx.now());
      if (!clientId) throw refusal("too_many_attempts", 429);
      return reply.code(201).send({
        client_id: clientId,
        redirect_uris: [CLAUDE_CALLBACK],
        token_endpoint_auth_method: "none",
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
      });
    });

    // Claude sends the Member's browser here. An unknown client or another callback goes to the
    // Allow page with no request, which says it is no longer valid: the browser is never sent to an
    // address that isn't Claude's. Anything else wrong goes back to Claude with the reason. No HEAD:
    // it would keep a request nobody reads.
    app.get("/oauth/authorize", { config: { public: true }, exposeHeadRoute: false }, async (request, reply) => {
      const { allowPageUrl, mcpUrl } = settings();
      const query = request.query as Record<string, unknown>;
      const clientId = query.client_id;
      const known = typeof clientId === "string" && isUuid(clientId) && query.redirect_uri === CLAUDE_CALLBACK && (await isClient(ctx.db, clientId));
      if (!known) return reply.redirect(allowPageUrl, 303);

      const backWith = (error: string) => reply.redirect(callbackWith({ error, state: oauthState.safeParse(query.state).data }), 303);
      if (query.response_type !== "code") return backWith("unsupported_response_type");
      if (!isMcpUrl(query.resource, mcpUrl)) return backWith("invalid_target");
      const asked = pkce.safeParse(query);
      if (!asked.success) return backWith("invalid_request");

      const { code_challenge, state } = asked.data;
      const kept = await requestConnection(ctx.db, { clientId, codeChallenge: code_challenge, state, mcpUrl }, visitor(request), ctx.now());
      if ("refused" in kept) return kept.refused === "unknown_client" ? reply.redirect(allowPageUrl, 303) : backWith("temporarily_unavailable");
      // In the fragment, as an invitation's token is: no server logs it.
      return reply.redirect(`${allowPageUrl}#request=${kept.request}`, 303);
    });

    // What the Allow page needs. The Member's session is a SameSite=Lax cookie, the body is JSON
    // only, and an answer needs the confirmation this read gives, which another site can't see.
    app.post("/v1/claude-connection/request", { schema: { body: openClaudeRequest, response: { 200: pendingClaudeRequest } } }, async (request) => {
      const opened = await openRequest(ctx.db, ctx.requireMember(request), request.body.request, ctx.now());
      if (!opened) throw refusal("invalid_claude_request");
      return opened;
    });
    for (const how of ["allow", "refuse"] as const) {
      app.post(`/v1/claude-connection/${how}`, { schema: { body: answerClaudeRequest, response: { 200: answeredClaudeRequest } } }, async (request) => {
        const answered = await answerRequest(ctx.db, ctx.requireMember(request), { ...request.body, allow: how === "allow" }, ctx.now());
        if (!answered) throw refusal("invalid_claude_request");
        return { redirectTo: callbackWith(answered) };
      });
    }

    // Its own scope, so no other route reads a form body, which a form on another site could send.
    await app.register(async (tokenRoute) => {
      tokenRoute.removeAllContentTypeParsers();
      tokenRoute.addContentTypeParser("application/x-www-form-urlencoded", { parseAs: "string" }, async (_request: FastifyRequest, body: string) => formFields(body));

      tokenRoute.post("/oauth/token", { config: { public: true } }, async (request) => {
        const { mcpUrl } = settings();
        const fields = (request.body ?? {}) as Record<string, string>;
        /** The grant's fields, checked. Left out, the address is the one the code or token is bound to. */
        const read = <T extends { client_id: string; resource?: string | undefined }>(schema: z.ZodType<T>): T => {
          const grant = schema.safeParse(fields);
          if (!grant.success) throw refusal("invalid_request");
          if (grant.data.resource !== undefined && !isMcpUrl(grant.data.resource, mcpUrl)) throw refusal("invalid_target");
          if (!isUuid(grant.data.client_id)) throw refusal("invalid_client", 401);
          return grant.data;
        };
        let tokens: ClaudeTokens | TokenRefusal;
        if (fields.grant_type === "authorization_code") {
          const { client_id: clientId, code, code_verifier: verifier, redirect_uri } = read(codeGrant);
          // OAuth 2.1 no longer sends it here; OAuth 2.0 does, and then it must be the one callback.
          if (redirect_uri !== undefined && redirect_uri !== CLAUDE_CALLBACK) throw refusal("invalid_grant");
          tokens = await exchangeCode(ctx.db, { clientId, code, verifier, mcpUrl }, ctx.now());
        } else if (fields.grant_type === "refresh_token") {
          const { client_id: clientId, refresh_token: refreshToken } = read(refreshGrant);
          tokens = await refreshTokens(ctx.db, { clientId, refreshToken, mcpUrl }, ctx.now());
        } else {
          throw refusal(fields.grant_type ? "unsupported_grant_type" : "invalid_request");
        }
        if (typeof tokens === "string") throw refusal(tokens, tokens === "invalid_client" ? 401 : 400);
        return tokens;
      });
    });
  };
