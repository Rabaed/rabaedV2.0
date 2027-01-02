import { randomInt, randomUUID } from "node:crypto";
import {
  closeOnboardingLead,
  confirmRegisterImportFor,
  createEngineer,
  listOnboardingLeads,
  onboardCompany,
  previewRegisterImportFor,
  type CloseLeadResult,
} from "@rabaed/admin/services";
import { createDb } from "@rabaed/db";
import { runAsOwner, testDatabaseUrls, withoutSignature, withoutStamp } from "@rabaed/db/test-support";
import type {
  AdminPreviewRegisterImportRequest,
  BaseRole,
  CreateProjectRequest,
  InviteMemberRequest,
  OnboardCompanyRequest,
  OnboardingLeads,
  StartedDocumentUpload,
} from "@rabaed/domain";
import { invitationTokenOf, type MailMessage, type Mailer } from "@rabaed/mailer";
import type { FastifyInstance, LightMyRequestResponse } from "fastify";
import { expect } from "vitest";
import { buildApp, SESSION_COOKIE } from "../../src/app.ts";
import type { ApiConfig } from "../../src/config.ts";
import { createFileStore, ensureLocalBucket, fileStoreSettingsFromEnv } from "../../src/documents/file-store.ts";

export const HOUR = 3_600_000;

/**
 * Asserts the answer to something the caller may not see: exactly what an id
 * that doesn't exist gets, 404 with the body `{ error: "not_found" }` and nothing
 * else (visibility.md), so it never tells whether the thing exists.
 */
export async function expectHidden(response: LightMyRequestResponse | Promise<LightMyRequestResponse>, label?: string) {
  const res = await response;
  expect({ status: res.statusCode, body: res.body }, label).toEqual({
    status: 404,
    body: JSON.stringify({ error: "not_found" }),
  });
}

/**
 * A read for expectHiddenFrom (@rabaed/db/test-support, RP-1095): `by` GETs `path`, and gets
 * `[body]` when they may see it, `[]` for the plain 404 (expectHidden's) when they may not.
 * Anything else fails, so a broken read never passes as "hidden".
 */
export const readById =
  <T = { id: string }>(path: string) =>
  async (by: Caller): Promise<T[]> => {
    const res = await by.get(path);
    if (res.statusCode === 200) return [res.json() as T];
    await expectHidden(res, path);
    return [];
  };

export const testConfig: ApiConfig = {
  sessionTtlMs: 12 * HOUR,
  invitationTtlMs: 72 * HOUR,
  webUrl: "https://web.rabaed.test",
  cookieSecure: true,
  version: "0123abc",
  documents: { maxBytes: 1024 * 1024, contentTypes: ["application/pdf", "image/jpeg", "image/png", "text/plain"] },
};

type Method = "GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE";

/**
 * A file to upload to a Work Item: to a named file field with `fieldKey` (a
 * checklist item's photo with `itemKey` too), else to the Attachments System Field.
 * With `reply`, the field is a reply Screen's (ADR 0024); with `annotatedFromId`,
 * the file is that photo's annotated copy, naming no field (RP-656).
 */
export interface TestFile {
  fieldKey?: string;
  itemKey?: string;
  reply?: boolean;
  annotatedFromId?: string;
  fileName: string;
  contentType: string;
  body: string | Uint8Array;
}

/**
 * Uploads a file to a Work Item as the browser does (a signed URL from the API,
 * the file, then the API told it is there); returns the Document's id. Needs a
 * TestApi made with `files`.
 */
export async function uploadDocument(by: Caller, itemId: string, { body, ...file }: TestFile): Promise<string> {
  const documents = `/v1/work-items/${itemId}/documents`;
  const sizeBytes = typeof body === "string" ? Buffer.byteLength(body) : body.byteLength;
  const started = await by.post(documents, { ...file, sizeBytes });
  expect(started.statusCode, started.body).toBe(201);
  const { id, upload } = started.json() as StartedDocumentUpload;
  const stored = await fetch(upload.url, { method: upload.method, headers: upload.headers, body });
  expect(stored.status).toBe(200);
  const confirmed = await by.post(`${documents}/${id}/confirm`);
  expect(confirmed.statusCode, confirmed.body).toBe(204);
  return id;
}

/**
 * The MAR Form Version 2's Datasheet (a PDF, required to leave Draft; RP-286),
 * uploaded so a MAR can be sent for review.
 */
export const attachDatasheet = (by: Caller, itemId: string) =>
  uploadDocument(by, itemId, { fieldKey: "datasheet", fileName: "datasheet.pdf", contentType: "application/pdf", body: "%PDF-1.7 a datasheet (test)" });

/** Calls the API like one browser: keeps the session cookie between requests. */
export interface Caller {
  get(url: string): Promise<LightMyRequestResponse>;
  post(url: string, body?: unknown): Promise<LightMyRequestResponse>;
  patch(url: string, body?: unknown): Promise<LightMyRequestResponse>;
  delete(url: string): Promise<LightMyRequestResponse>;
  request(method: Method, url: string, body?: unknown): Promise<LightMyRequestResponse>;
  /** POSTs `payload` as it is, with `contentType`: a body that is not JSON, or not what it says it is. */
  postRaw(url: string, payload: string, contentType: string): Promise<LightMyRequestResponse>;
  /** The current session token, to replay it after sign-out. */
  readonly sessionToken: string | undefined;
  /** Replaces the session token (e.g. to replay an old one). */
  useSessionToken(token: string | undefined): void;
}

export interface OnboardedCompany {
  companyId: string;
  authorizedPerson: { id: string; email: string };
  invitationToken: string;
  crNumber: string;
  vatNumber: string;
}

export interface InvitedMember {
  id: string;
  email: string;
  invitationToken: string;
}

export interface CreatedProject {
  id: string;
  projectNumber: number;
}

export interface TestApi {
  /** A caller with no session. */
  anonymous(): Caller;
  /** A caller with no session from a visitor at `address`, as web forwards it (X-Forwarded-For; RP-157). */
  visitor(address: string): Caller;
  /** A new Rabaed Engineer, created as the `engineer:create` script does; returns their id. */
  engineer(): Promise<string>;
  /**
   * A Rabaed Engineer onboards a Company with unique CR, VAT and email, through
   * Rabaed Admin's onboarding service (apps/admin); overrides replace parts of the request.
   */
  onboardCompany(overrides?: Partial<OnboardCompanyRequest>): Promise<OnboardedCompany>;
  /** A Rabaed Engineer reads the onboarding leads, with a reason, through Rabaed Admin's service. */
  onboardingLeads(reason: string): Promise<OnboardingLeads["leads"]>;
  /** A Rabaed Engineer closes an open onboarding lead, with a reason, through Rabaed Admin's service. */
  closeOnboardingLead(leadId: string, reason: string): Promise<CloseLeadResult>;
  /**
   * A new Rabaed Engineer (named `fullName`) imports a register for a Participant through
   * Rabaed Admin's service (RP-645): previews it as its default Member, then confirms it.
   */
  engineerImport(
    request: AdminPreviewRegisterImportRequest,
    fullName?: string,
  ): Promise<{ engineer: { id: string; email: string; fullName: string }; importId: string; rowsCreated: number }>;
  /**
   * Accepts an invitation and returns the signed-in caller. Like every Member of the test
   * database, they have a Signature by default (RP-85, @rabaed/db/test-support test-defaults.ts);
   * `withoutSignature` ends it, for a test of the gate.
   */
  acceptInvitation(token: string, password?: string): Promise<Caller>;
  /** Ends the Member's Signature in force, as the owner: they have none until they add one (RP-85). */
  withoutSignature(memberId: string): Promise<void>;
  /**
   * Takes the Company's Stamp away, as the owner: none of its Members can act until its
   * Authorized Person adds one. Every Company of the test database has one by default (RP-617).
   */
  withoutStamp(companyId: string): Promise<void>;
  /** Onboards a Company and signs its Authorized Person in. */
  authorizedPerson(): Promise<{ company: OnboardedCompany; caller: Caller }>;
  /** The Authorized Person (`by`) invites a Member; overrides replace parts of the request. */
  inviteMember(by: Caller, overrides?: Partial<InviteMemberRequest>): Promise<InvitedMember>;
  /** The Authorized Person (`by`) invites a Member, who accepts and is signed in. */
  member(by: Caller): Promise<{ member: InvitedMember; caller: Caller }>;
  /** Onboards a Company and signs its Authorized Person in, flagged as a Project Creator. */
  projectCreator(): Promise<{ company: OnboardedCompany; caller: Caller }>;
  /** `by` (a Project Creator) creates a Project; overrides replace parts of the request. */
  createProject(by: Caller, overrides?: Partial<CreateProjectRequest>): Promise<CreatedProject>;
  /**
   * A Project Admin (`by`) invites a Company, whose Authorized Person (signed in
   * with the default password) accepts (ADR 0009); returns the Participant's id.
   */
  addParticipant(by: Caller, projectId: string, company: OnboardedCompany, role: BaseRole): Promise<string>;
  /** The Participant's Authorized Person (`by`) adds a Member of their Company to the Project. */
  addProjectMember(by: Caller, participantId: string, memberId: string): Promise<void>;
  /** Signs in; `locale` is the browser's language, as the web app sends it. */
  signIn(email: string, password: string, locale?: string): Promise<Caller>;
  /**
   * Moves the API's clock forward by `ms` and signs every Member this api signed in
   * (`member`, `authorizedPerson`, `projectCreator`, `acceptInvitation`, `signIn`)
   * in again, each `Caller` keeping working through `useSessionToken`. Use this,
   * not `advanceClock`. Upload Documents before calling it: a presigned upload
   * signed in the future is rejected by the file store.
   */
  later(ms: number): Promise<void>;
  /** The API's clock now. */
  now(): Date;
  /**
   * Moves the API's clock forward and nothing else: every session ends (the 12-hour
   * TTL), and so does the signature of a presigned upload. Only for a test that
   * wants sessions to expire; otherwise use `later`.
   */
  advanceClock(ms: number): void;
  /** Every email the api sent, kept instead of delivered (RP-1052). */
  mailbox: Mailbox;
  close(): Promise<void>;
}

/** The emails a TestApi's api sent, newest last. */
export interface Mailbox {
  messages: MailMessage[];
  to(email: string): MailMessage[];
  /** The token in the newest invitation email to `email`: the test-only way to an invitation's token. */
  invitationToken(email: string): string;
}

export const DEFAULT_PASSWORD = "a long enough test password";

const digits = (n: number) => Array.from({ length: n }, () => randomInt(10)).join("");
export const uniqueCr = () => digits(10);
export const uniqueVat = () => `3${digits(13)}3`;
export const uniqueEmail = (who: string) => `${who}-${randomUUID().slice(0, 8)}@rabaed.test`;

function cookieFrom(res: LightMyRequestResponse): { value: string } | undefined {
  const cookie = res.cookies.find((c) => c.name === SESSION_COOKIE);
  return cookie ? { value: cookie.value } : undefined;
}

function callerFor(app: FastifyInstance, headers: Record<string, string> = {}): Caller {
  let token: string | undefined;
  const request = async (method: Method, url: string, body?: unknown) => {
    const res = await app.inject({
      method,
      url,
      headers,
      cookies: token ? { [SESSION_COOKIE]: token } : {},
      ...(body === undefined ? {} : { payload: body as object }),
    });
    const set = cookieFrom(res);
    if (set) token = set.value || undefined;
    return res;
  };
  return {
    request,
    postRaw: (url, payload, contentType) =>
      app.inject({ method: "POST", url, payload, headers: { ...headers, "content-type": contentType }, cookies: token ? { [SESSION_COOKIE]: token } : {} }),
    get: (url) => request("GET", url),
    post: (url, body) => request("POST", url, body ?? {}),
    patch: (url, body) => request("PATCH", url, body ?? {}),
    delete: (url) => request("DELETE", url),
    get sessionToken() {
      return token;
    },
    useSessionToken(value) {
      token = value;
    },
  };
}

/** The body of a sign-in; `locale` is left out when the browser sent none. */
function credentialsFor(email: string, password: string, locale?: string) {
  return { email, password, ...(locale ? { locale } : {}) };
}

function expectStatus(res: LightMyRequestResponse, status: number, what: string) {
  if (res.statusCode !== status) throw new Error(`${what}: expected ${status}, got ${res.statusCode} ${res.body}`);
}

/**
 * `files`: the suite uploads and downloads Documents, through the local file
 * store (FILE_STORE_ENDPOINT; docker-compose.yml locally, ci.yml in CI).
 * `config` replaces testConfig, for a suite of a feature that is off by default.
 */
export async function createTestApi(options: { databaseUrl?: string; files?: boolean; mailer?: Mailer; config?: ApiConfig } = {}): Promise<TestApi> {
  const urls = testDatabaseUrls();
  const db = createDb(options.databaseUrl ?? urls.app);
  // Rabaed Admin's connection, for onboarding only: the customer api has none (ADR 0010).
  const adminDb = createDb(urls.admin, { max: 2 });
  const migratorDb = createDb(urls.migrator, { max: 1 });
  let offset = 0;
  const now = () => new Date(Date.now() + offset);
  let files;
  if (options.files) {
    const settings = fileStoreSettingsFromEnv();
    await ensureLocalBucket(settings);
    files = createFileStore(settings);
  }
  // Emails are kept, never sent; `mailer` replaces this, e.g. with one that fails.
  const messages: MailMessage[] = [];
  const mailbox: Mailbox = {
    messages,
    to: (email) => messages.filter((m) => m.to === email),
    invitationToken(email) {
      const last = mailbox.to(email).filter((m): m is MailMessage<"invitation"> => m.template === "invitation").at(-1);
      if (!last) throw new Error(`no invitation emailed to ${email}`);
      return invitationTokenOf(last);
    },
  };
  const mailer: Mailer = options.mailer ?? { send: async (message) => void messages.push(message as MailMessage) };
  // A test's unexpected 500 prints its cause beside the failed assertion.
  const app = await buildApp({ db, config: options.config ?? testConfig, now, logger: "errors", mailer, ...(files ? { files } : {}) });

  // One Engineer per TestApi does every onboarding.
  let engineerId: string | undefined;
  const theEngineer = async () => (engineerId ??= await api.engineer());

  // Every Member signed in through this api, to sign in again when the clock moves.
  const signedIn = new Map<Caller, { email: string; password: string; locale?: string }>();
  // The email an invitation was sent to, learned when onboarding or inviting.
  const invitedEmails = new Map<string, string>();

  const api: TestApi = {
    anonymous: () => callerFor(app),
    visitor: (address) => callerFor(app, { "x-forwarded-for": address }),

    async engineer() {
      return createEngineer(migratorDb, { email: uniqueEmail("engineer"), fullName: "Test Engineer", password: DEFAULT_PASSWORD });
    },

    async onboardCompany(overrides = {}) {
      const body: OnboardCompanyRequest = {
        legalName: { en: "Test Constructions", ar: "إنشاءات الاختبار" },
        crNumber: uniqueCr(),
        vatNumber: uniqueVat(),
        authorizedPerson: {
          email: uniqueEmail("authorized-person"),
          fullName: { en: "Test Person", ar: "شخص الاختبار" },
          locale: "en",
        },
        reason: "Signed contract, test onboarding",
        ...overrides,
      };
      const result = await onboardCompany(adminDb, await theEngineer(), body, now(), testConfig.invitationTtlMs);
      if (!result.ok) throw new Error(`onboard company: duplicate ${result.conflict}`);
      invitedEmails.set(result.invitation.token, body.authorizedPerson.email);
      return {
        companyId: result.companyId,
        authorizedPerson: { id: result.authorizedPersonId, email: body.authorizedPerson.email },
        invitationToken: result.invitation.token,
        crNumber: body.crNumber,
        vatNumber: body.vatNumber,
      };
    },

    async onboardingLeads(reason) {
      return listOnboardingLeads(adminDb, await theEngineer(), reason);
    },

    async closeOnboardingLead(leadId, reason) {
      return closeOnboardingLead(adminDb, await theEngineer(), leadId, reason, now());
    },

    async engineerImport(request, fullName = "Test Engineer") {
      const engineer = { email: uniqueEmail("engineer"), fullName };
      const engineerId = await createEngineer(migratorDb, { ...engineer, password: DEFAULT_PASSWORD });
      const previewed = await previewRegisterImportFor(adminDb, engineerId, request, now());
      if (!previewed.ok) throw new Error(`engineer preview: ${previewed.reason}`);
      const confirmed = await confirmRegisterImportFor(adminDb, engineerId, previewed.id, request.for.reason, now());
      if (!confirmed.ok) throw new Error(`engineer confirm: ${confirmed.reason}`);
      return { engineer: { id: engineerId, ...engineer }, importId: previewed.id, rowsCreated: confirmed.rowsCreated };
    },

    async acceptInvitation(token, password = DEFAULT_PASSWORD) {
      const caller = callerFor(app);
      expectStatus(await caller.post("/v1/invitations/accept", { token, password }), 204, "accept invitation");
      // A token this api did not issue has no known email: that caller is not signed in again by `later`.
      const email = invitedEmails.get(token);
      if (email) signedIn.set(caller, { email, password });
      return caller;
    },

    async withoutSignature(memberId) {
      await withoutSignature(runAsOwner(migratorDb), memberId);
    },

    async withoutStamp(companyId) {
      await withoutStamp(runAsOwner(migratorDb), companyId);
    },

    async authorizedPerson() {
      const company = await api.onboardCompany();
      return { company, caller: await api.acceptInvitation(company.invitationToken) };
    },

    async inviteMember(by, overrides = {}) {
      const body: InviteMemberRequest = {
        email: uniqueEmail("member"),
        fullName: { en: "Test Member", ar: "عضو الاختبار" },
        locale: "en",
        ...overrides,
      };
      const res = await by.post("/v1/members", body);
      expectStatus(res, 201, "invite member");
      // The token reaches the invitee by email only (RP-1052).
      const token = mailbox.invitationToken(body.email);
      invitedEmails.set(token, body.email);
      return { id: res.json().memberId, email: body.email, invitationToken: token };
    },

    async member(by) {
      const member = await api.inviteMember(by);
      return { member, caller: await api.acceptInvitation(member.invitationToken) };
    },

    async projectCreator() {
      const { company, caller } = await api.authorizedPerson();
      const res = await caller.patch(`/v1/members/${company.authorizedPerson.id}`, { canCreateProjects: true });
      expectStatus(res, 200, "flag project creator");
      return { company, caller };
    },

    async createProject(by, overrides = {}) {
      const body: CreateProjectRequest = {
        name: { en: "Riyadh Gate Tower", ar: "برج بوابة الرياض" },
        code: "TWR",
        role: "contractor",
        ...overrides,
      };
      const res = await by.post("/v1/projects", body);
      expectStatus(res, 201, "create project");
      const json = res.json();
      return { id: json.projectId, projectNumber: json.projectNumber };
    },

    async addParticipant(by, projectId, company, role) {
      const res = await by.post(`/v1/projects/${projectId}/participants`, { crNumber: company.crNumber, role });
      expectStatus(res, 202, "invite participant");
      const invited = await api.signIn(company.authorizedPerson.email, DEFAULT_PASSWORD);
      // The newest pending invitation: the one just sent.
      const participantId: string = (await invited.get("/v1/participant-invitations")).json().invitations[0].id;
      expectStatus(await invited.post(`/v1/participant-invitations/${participantId}/accept`), 204, "accept participant invitation");
      return participantId;
    },

    async addProjectMember(by, participantId, memberId) {
      expectStatus(await by.post(`/v1/participants/${participantId}/members`, { memberId }), 204, "add project member");
    },

    async signIn(email, password, locale) {
      const caller = callerFor(app);
      const credentials = credentialsFor(email, password, locale);
      expectStatus(await caller.post("/v1/session", credentials), 204, "sign in");
      signedIn.set(caller, credentials);
      return caller;
    },

    async later(ms) {
      offset += ms;
      for (const [caller, { email, password, locale }] of signedIn) {
        const again = callerFor(app);
        expectStatus(await again.post("/v1/session", credentialsFor(email, password, locale)), 204, "sign in again");
        caller.useSessionToken(again.sessionToken);
      }
    },

    now,

    advanceClock(ms) {
      offset += ms;
    },

    mailbox,

    async close() {
      await app.close();
      await Promise.all([db.destroy(), adminDb.destroy(), migratorDb.destroy()]);
    },
  };
  return api;
}
