import { z } from "zod";
import { bilingualText } from "./company.ts";

// What the Allow page needs to let a Member allow or refuse Claude (RP-1331; ADR 0032). The
// api's /oauth/authorize, where Claude sends the browser, leads to the page with a pending request
// in the address's fragment (`#request=…`), and the page sends it in a body, so no log holds it.
// Each route answers 404 `claude_connection_off` while the setting is off, and 400
// `invalid_claude_request` for a request that can no longer be answered.

const secret = z.string().min(1).max(200);

/** POST /v1/claude-connection/request: opens a pending request as the signed-in Member. */
export const openClaudeRequest = z.object({ request: secret });
export type OpenClaudeRequest = z.infer<typeof openClaudeRequest>;

/** The Member the connection would read as, and what the page sends back with their answer. */
export const pendingClaudeRequest = z.object({
  member: z.object({ fullName: bilingualText, email: z.string() }),
  company: z.object({ legalName: bilingualText }),
  /**
   * Only the page that names this Member can answer for them: another site can't read it, and
   * opening the request again, as anyone, replaces it.
   */
  confirmation: z.string(),
});
export type PendingClaudeRequest = z.infer<typeof pendingClaudeRequest>;

/** POST /v1/claude-connection/allow and /refuse. */
export const answerClaudeRequest = z.object({ request: secret, confirmation: secret });
export type AnswerClaudeRequest = z.infer<typeof answerClaudeRequest>;

/** Where the browser goes next: back to Claude, always at its own callback. */
export const answeredClaudeRequest = z.object({ redirectTo: z.url() });
export type AnsweredClaudeRequest = z.infer<typeof answeredClaudeRequest>;
