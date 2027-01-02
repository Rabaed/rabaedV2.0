import { createHash } from "node:crypto";
import { hashToken, newToken } from "@rabaed/auth";
import type { Db } from "@rabaed/db";
import { sql } from "kysely";
import { CLAUDE_SIGN_IN } from "./settings.ts";

// Claude's tokens (RP-1331; migration 20280102000000_claude_connection.sql): made here, and
// stored only as hashes.

/** What Claude gets for a code or a refresh token (RFC 6749, 5.1). */
export interface ClaudeTokens {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  refresh_token: string;
}

export type TokenRefusal = "invalid_client" | "invalid_grant";

/** Makes a pair, asks the database to take its hashes, and gives the pair only if it did. */
async function issue(take: (accessHash: Buffer, refreshHash: Buffer) => Promise<{ outcome: "issued" | TokenRefusal } | undefined>): Promise<ClaudeTokens | TokenRefusal> {
  const access = newToken();
  const refresh = newToken();
  const { outcome } = (await take(access.hash, refresh.hash))!;
  if (outcome !== "issued") return outcome;
  return { access_token: access.token, token_type: "Bearer", expires_in: CLAUDE_SIGN_IN.accessTokenSeconds, refresh_token: refresh.token };
}

/** Exchanges a code the Member's Allow gave, once, for a connection's first tokens. */
export function exchangeCode(db: Db, request: { clientId: string; code: string; verifier: string; mcpUrl: string }, now: Date): Promise<ClaudeTokens | TokenRefusal> {
  const challenge = createHash("sha256").update(request.verifier).digest("base64url");
  return issue(async (accessHash, refreshHash) => {
    const { rows } = await sql<{ outcome: "issued" | TokenRefusal }>`
      select app.exchange_claude_code(
        ${request.clientId}::uuid, ${hashToken(request.code)}, ${challenge}, ${request.mcpUrl},
        ${accessHash}, ${refreshHash}, ${now}, make_interval(secs => ${CLAUDE_SIGN_IN.accessTokenSeconds})
      ) as outcome
    `.execute(db);
    return rows[0];
  });
}

/** Replaces a refresh token with a new pair. */
export function refreshTokens(db: Db, request: { clientId: string; refreshToken: string; mcpUrl: string }, now: Date): Promise<ClaudeTokens | TokenRefusal> {
  return issue(async (accessHash, refreshHash) => {
    const { rows } = await sql<{ outcome: "issued" | TokenRefusal }>`
      select app.refresh_claude_token(
        ${request.clientId}::uuid, ${hashToken(request.refreshToken)}, ${request.mcpUrl},
        ${accessHash}, ${refreshHash}, ${now},
        make_interval(secs => ${CLAUDE_SIGN_IN.accessTokenSeconds}), make_interval(secs => ${CLAUDE_SIGN_IN.retrySeconds})
      ) as outcome
    `.execute(db);
    return rows[0];
  });
}

/**
 * The connection and Member an access token reads as at `mcpUrl`, or null when it is refused. Asked
 * at every call: an ended connection, or a Member no longer active, stops at the next one.
 */
export async function resolveClaudeToken(db: Db, token: string, mcpUrl: string, now: Date): Promise<{ connectionId: string; memberId: string } | null> {
  const { rows } = await sql<{ connection_id: string; member_id: string }>`
    select connection_id, member_id from app.claude_token_principal(${hashToken(token)}, ${mcpUrl}, ${now})
  `.execute(db);
  const row = rows[0];
  return row ? { connectionId: row.connection_id, memberId: row.member_id } : null;
}
