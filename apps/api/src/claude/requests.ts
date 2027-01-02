import { hashToken, newToken } from "@rabaed/auth";
import { withMember, type Db } from "@rabaed/db";
import type { PendingClaudeRequest } from "@rabaed/domain";
import { sql } from "kysely";
import { CLAUDE_SIGN_IN } from "./settings.ts";

// Claude registers and asks; a Member opens the request and answers it (RP-1331; migration
// 20280102000000_claude_connection.sql).

/** Registers Claude: the client's id, or null past the visitor's limit. */
export async function registerClient(db: Db, visitorSha256: Buffer, now: Date): Promise<string | null> {
  const { registrationsPerVisitor, windowMinutes, unusedHours } = CLAUDE_SIGN_IN;
  const { rows } = await sql<{ client_id: string | null }>`
    select app.register_claude_client(
      ${visitorSha256}, ${now}, ${registrationsPerVisitor}::integer,
      make_interval(mins => ${windowMinutes}::integer), make_interval(hours => ${unusedHours}::integer)
    ) as client_id
  `.execute(db);
  return rows[0]!.client_id;
}

export async function isClient(db: Db, clientId: string): Promise<boolean> {
  const { rows } = await sql<{ known: boolean }>`select app.is_claude_client(${clientId}::uuid) as known`.execute(db);
  return rows[0]!.known;
}

/** Keeps a request of a registered client: what the Allow page opens it with, or why it was not kept. */
export async function requestConnection(
  db: Db,
  asked: { clientId: string; codeChallenge: string; state: string | undefined; mcpUrl: string },
  visitorSha256: Buffer,
  now: Date,
): Promise<{ request: string } | { refused: "unknown_client" | "too_many_attempts" }> {
  const { token: request, hash } = newToken();
  const { requestMinutes, requestsPerVisitor, windowMinutes } = CLAUDE_SIGN_IN;
  const { rows } = await sql<{ outcome: "requested" | "unknown_client" | "too_many_attempts" }>`
    select app.request_claude_connection(
      ${asked.clientId}::uuid, ${hash}, ${asked.codeChallenge}, ${asked.state ?? null}, ${asked.mcpUrl},
      ${visitorSha256}, ${now}, make_interval(mins => ${requestMinutes}::integer),
      ${requestsPerVisitor}::integer, make_interval(mins => ${windowMinutes}::integer)
    ) as outcome
  `.execute(db);
  const { outcome } = rows[0]!;
  return outcome === "requested" ? { request } : { refused: outcome };
}

/** The Member opens a request: who would be connected, or null when it can no longer be answered. */
export async function openRequest(db: Db, memberId: string, request: string, now: Date): Promise<PendingClaudeRequest | null> {
  const { token: confirmation, hash } = newToken();
  return withMember(db, memberId, async (trx) => {
    const { rows } = await sql<{ opened: boolean }>`select app.open_claude_request(${hashToken(request)}, ${hash}, ${now}) as opened`.execute(trx);
    if (!rows[0]!.opened) return null;
    const row = await trx
      .selectFrom("member as m")
      .innerJoin("company as c", "c.id", "m.company_id")
      .select(["m.full_name", "m.email", "c.legal_name"])
      .where("m.id", "=", memberId)
      .executeTakeFirstOrThrow();
    return { member: { fullName: row.full_name, email: row.email }, company: { legalName: row.legal_name }, confirmation };
  });
}

/** What Claude's callback gets: a code or a refusal, with the state Claude sent. */
export type ClaudeAnswer = { code: string; state: string | null } | { error: "access_denied"; state: string | null };

/** The Member's answer, once; null when the request can't be answered with this confirmation by this Member. */
export async function answerRequest(
  db: Db,
  memberId: string,
  { request, confirmation, allow }: { request: string; confirmation: string; allow: boolean },
  now: Date,
): Promise<ClaudeAnswer | null> {
  const code = allow ? newToken() : null;
  const { rows } = await withMember(db, memberId, (trx) =>
    sql<{ state: string | null }>`
      select state from app.answer_claude_request(
        ${hashToken(request)}, ${hashToken(confirmation)}, ${code?.hash ?? null}::bytea, ${now},
        make_interval(mins => ${CLAUDE_SIGN_IN.codeMinutes}::integer)
      )
    `.execute(trx),
  );
  const row = rows[0];
  if (!row) return null;
  return code ? { code: code.token, state: row.state } : { error: "access_denied", state: row.state };
}
