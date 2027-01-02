// The fixed rules of Claude's sign-in (RP-1331; spec RP-1328 "Sign-in (OAuth)"; ADR 0032).

/**
 * The one callback Rabaed sends an answer to: the hosted Claude apps' (web, desktop and phone;
 * claude.com/docs/connectors/building/authentication, read 2027-01-02). This, not the
 * registration, is what keeps other apps out.
 */
export const CLAUDE_CALLBACK = "https://claude.ai/api/mcp/auth_callback";

/** The MCP endpoint's path on the api (CLAUDE_MCP_URL ends with it). */
export const MCP_PATH = "/mcp";

export const CLAUDE_SIGN_IN = {
  /** Time for the Member to sign in and read the page. */
  requestMinutes: 15,
  codeMinutes: 5,
  accessTokenSeconds: 3600,
  /** A replaced refresh token still works this long, for a request Claude retried (it waits 30 s for an answer). */
  retrySeconds: 60,
  /** A registration that led to no connection, or a request past its end, is deleted after this. */
  unusedHours: 24,
  windowMinutes: 60,
  /**
   * Per visitor in the window. Claude registers from Anthropic's own few addresses, once for every
   * connection any Member makes, so all of them count as one visitor here.
   */
  registrationsPerVisitor: 300,
  /** A request comes from the Member's own browser, or their office's shared address. */
  requestsPerVisitor: 60,
} as const;
