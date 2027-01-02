import { appVersion, contentType, defaultDocumentContentTypes, defaultDocumentMaxBytes, optionalSecret, visitorForwardSecret } from "@rabaed/domain";
import { z } from "zod";
import { MCP_PATH } from "./claude/settings.ts";

export interface ApiConfig {
  sessionTtlMs: number;
  invitationTtlMs: number;
  /** The customer web (WEB_URL), which invitation emails link to; without it, inviting a Member fails. */
  webUrl?: string;
  /** Send the session cookie over HTTPS only. True everywhere except local http. */
  cookieSecure: boolean;
  /** The deployed commit, reported by /health; `local` in development. */
  version: string;
  /** What a Document may be: its largest size, and its file types. */
  documents: { maxBytes: number; contentTypes: string[] };
  /**
   * VISITOR_FORWARD_SECRET: with it, web names the visitor a public route's limit counts (visitor.ts, RP-1230).
   * Without it, the limit counts the direct caller.
   */
  visitorForwardSecret?: string;
  /**
   * The Claude Connection (ADR 0032), off unless this is set: the public address Claude calls (CLAUDE_MCP_URL), which
   * its tokens are bound to, and web's Allow page.
   */
  claudeConnection?: { mcpUrl: string; allowPageUrl: string };
}

const HOUR = 3_600_000;
const MB = 1024 * 1024;

/**
 * CLAUDE_MCP_URL, or a refusal: the api's public address with the endpoint's path, exactly as Claude sends it back in
 * `resource` (lower case, no default port, no trailing slash). Plain http only on this machine.
 */
function claudeMcpUrl(value: string): string {
  const url = URL.canParse(value) ? new URL(value) : undefined;
  const local = url?.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname);
  if (!url || !(url.protocol === "https:" || local) || value !== `${url.origin}${MCP_PATH}`) {
    throw new Error(`CLAUDE_MCP_URL must be the api's public https address and ${MCP_PATH}, e.g. https://api.example.com${MCP_PATH}`);
  }
  return value;
}

export function apiConfigFromEnv(source: NodeJS.ProcessEnv = process.env): ApiConfig {
  const env = z
    .object({
      SESSION_TTL_HOURS: z.coerce.number().positive().default(12),
      INVITATION_TTL_HOURS: z.coerce.number().positive().default(72),
      WEB_URL: z.url().optional(),
      SESSION_COOKIE_SECURE: z.enum(["true", "false"]).default("true"),
      APP_VERSION: appVersion.default("local"),
      DOCUMENT_MAX_MB: z.coerce.number().positive().optional(),
      // Comma-separated media types, e.g. `application/pdf,image/png`.
      DOCUMENT_CONTENT_TYPES: z
        .string()
        .transform((list) => list.split(",").filter((t) => t.trim()))
        .pipe(z.array(contentType).min(1))
        .optional(),
      VISITOR_FORWARD_SECRET: visitorForwardSecret,
      CLAUDE_MCP_URL: optionalSecret,
    })
    .parse(source);
  if (env.CLAUDE_MCP_URL && !env.WEB_URL) throw new Error("CLAUDE_MCP_URL needs WEB_URL: the Allow page is on web");
  return {
    sessionTtlMs: env.SESSION_TTL_HOURS * HOUR,
    invitationTtlMs: env.INVITATION_TTL_HOURS * HOUR,
    ...(env.WEB_URL ? { webUrl: env.WEB_URL } : {}),
    cookieSecure: env.SESSION_COOKIE_SECURE === "true",
    version: env.APP_VERSION,
    documents: {
      maxBytes: env.DOCUMENT_MAX_MB ? Math.floor(env.DOCUMENT_MAX_MB * MB) : defaultDocumentMaxBytes,
      contentTypes: env.DOCUMENT_CONTENT_TYPES ?? [...defaultDocumentContentTypes],
    },
    ...(env.VISITOR_FORWARD_SECRET ? { visitorForwardSecret: env.VISITOR_FORWARD_SECRET } : {}),
    ...(env.CLAUDE_MCP_URL && env.WEB_URL
      ? { claudeConnection: { mcpUrl: claudeMcpUrl(env.CLAUDE_MCP_URL), allowPageUrl: new URL("/allow-claude", env.WEB_URL).href } }
      : {}),
  };
}
