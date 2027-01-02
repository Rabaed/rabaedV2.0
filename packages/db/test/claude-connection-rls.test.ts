// Seam 2: the Claude Connection's database side (RP-1331; 20280102000000_claude_connection.sql), as
// the app role. The Member answering a request is the acting one, a code and a token belong to one
// client and Member, and the tables are reached through the functions only. Seam 1 is
// apps/api/test/claude-sign-in.test.ts.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { sql } from "kysely";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, withMember, type Db } from "../src/index.ts";
import { digits, testDatabaseUrls } from "../test-support/index.ts";

const urls = testDatabaseUrls();
const RESOURCE = "https://api.rabaed.test/mcp";
const TABLES = ["claude_client", "claude_connection", "claude_authorization", "claude_token", "claude_visitor_attempt"];
const hash = () => randomBytes(32);

let migrator: pg.Client;
let app: Db;
let engineer = "";

const one = async (text: string, values: unknown[]) => (await migrator.query(text, values)).rows[0].id as string;

/** An active Member of a new Company. */
async function member(): Promise<string> {
  const name = (text: string) => JSON.stringify({ en: text, ar: text });
  const company = await one("insert into company (legal_name, cr_number, vat_number, onboarded_by) values ($1, $2, $3, $4) returning id", [name("C"), digits(10), `3${digits(13)}3`, engineer]);
  return one("insert into member (company_id, email, full_name, status) values ($1, $2, $3, 'active') returning id", [company, `claude-${randomUUID()}@rabaed.test`, name("M")]);
}

const register = async (visitor = hash(), limit = 5) =>
  (await sql<{ id: string | null }>`select app.register_claude_client(${visitor}, now(), ${limit}::int, interval '1 hour', interval '1 day') as id`.execute(app)).rows[0]!.id;

/** A request of a new client, with its PKCE challenge. */
async function request() {
  const client = (await register())!;
  const requestHash = hash();
  const challenge = createHash("sha256").update(randomUUID()).digest("base64url");
  await sql`select app.request_claude_connection(${client}::uuid, ${requestHash}, ${challenge}, 'state', ${RESOURCE}, ${hash()}, now(), interval '15 minutes', 5, interval '1 hour')`.execute(app);
  return { client, requestHash, challenge };
}

const open = (by: Db, requestHash: Buffer, confirmation: Buffer) =>
  sql<{ ok: boolean }>`select app.open_claude_request(${requestHash}, ${confirmation}, now()) as ok`.execute(by).then((r) => r.rows[0]!.ok);
const allow = (by: Db, requestHash: Buffer, confirmation: Buffer, code: Buffer) =>
  sql`select state from app.answer_claude_request(${requestHash}, ${confirmation}, ${code}, now(), interval '5 minutes')`.execute(by).then((r) => r.rows);
const exchange = (client: string, code: Buffer, challenge: string, access: Buffer) =>
  sql<{ outcome: string }>`select app.exchange_claude_code(${client}::uuid, ${code}, ${challenge}, ${RESOURCE}, ${access}, ${hash()}, now(), interval '1 hour') as outcome`
    .execute(app)
    .then((r) => r.rows[0]!.outcome);
const principal = (access: Buffer, resource = RESOURCE) =>
  sql<{ member_id: string }>`select member_id from app.claude_token_principal(${access}, ${resource}, now())`.execute(app).then((r) => r.rows.map((row) => row.member_id));

beforeAll(async () => {
  migrator = new pg.Client({ connectionString: urls.migrator });
  await migrator.connect();
  app = createDb(urls.app, { max: 2 });
  engineer = await one("insert into rabaed_engineer (email, full_name) values ($1, 'Seam Two') returning id", [`eng-${randomUUID()}@rabaed.test`]);
});
afterAll(async () => {
  await app?.destroy();
  await migrator?.end();
});

describe("a request", () => {
  it("is answered by the acting Member only, the one it was opened by, and the token reads as them", async () => {
    const [mine, other] = [await member(), await member()];
    const { client, requestHash, challenge } = await request();
    const [confirmation, code, access] = [hash(), hash(), hash()];

    // No acting Member: nothing to open or answer as.
    expect(await open(app, requestHash, confirmation)).toBe(false);
    expect(await withMember(app, mine, (trx) => open(trx, requestHash, confirmation))).toBe(true);
    expect(await allow(app, requestHash, confirmation, code)).toEqual([]);
    expect(await withMember(app, other, (trx) => allow(trx, requestHash, confirmation, code))).toEqual([]);
    expect(await withMember(app, mine, (trx) => allow(trx, requestHash, hash(), code))).toEqual([]);
    expect(await withMember(app, mine, (trx) => allow(trx, requestHash, confirmation, code))).toEqual([{ state: "state" }]);

    expect(await exchange((await register())!, code, challenge, hash())).toBe("invalid_grant");
    expect(await exchange(client, code, challenge, access)).toBe("issued");
    expect(await principal(access)).toEqual([mine]);
    expect(await principal(access, "https://other.example/mcp")).toEqual([]);
    expect(await principal(hash())).toEqual([]);
  });

  it("gives one connection when its code is exchanged twice at once, and that one ends", async () => {
    const mine = await member();
    const { client, requestHash, challenge } = await request();
    const [confirmation, code] = [hash(), hash()];
    await withMember(app, mine, (trx) => open(trx, requestHash, confirmation));
    await withMember(app, mine, (trx) => allow(trx, requestHash, confirmation, code));
    const outcomes = await Promise.all([exchange(client, code, challenge, hash()), exchange(client, code, challenge, hash())]);
    expect(outcomes.sort()).toEqual(["invalid_grant", "issued"]);
    const { rows } = await migrator.query("select end_reason from claude_connection where member_id = $1", [mine]);
    expect(rows).toEqual([{ end_reason: "code_reused" }]);
  });
});

describe("a Member whose Company is suspended", () => {
  it("is read by no token, and can't allow", async () => {
    const mine = await member();
    const { client, requestHash, challenge } = await request();
    const [confirmation, code, access] = [hash(), hash(), hash()];
    await withMember(app, mine, (trx) => open(trx, requestHash, confirmation));
    await withMember(app, mine, (trx) => allow(trx, requestHash, confirmation, code));
    expect(await exchange(client, code, challenge, access)).toBe("issued");
    expect(await principal(access)).toEqual([mine]);
    await migrator.query("update company set status = 'suspended' where id = (select company_id from member where id = $1)", [mine]);
    expect(await principal(access)).toEqual([]);
    expect(await withMember(app, mine, async (trx) => open(trx, (await request()).requestHash, hash()))).toBe(false);
  });
});

describe("the limit per visitor", () => {
  it("holds when the calls come at once", async () => {
    const visitor = hash();
    const ids = await Promise.all(Array.from({ length: 6 }, () => register(visitor, 3)));
    expect(ids.filter((id) => id !== null)).toHaveLength(3);
  });
});

describe("the tables", () => {
  it("are read and written through the functions only, by the app role and by Rabaed Admin's", async () => {
    const admin = createDb(urls.admin, { max: 1 });
    try {
      for (const role of [app, admin]) {
        for (const table of TABLES) {
          for (const statement of [sql`select * from ${sql.table(table)}`, sql`delete from ${sql.table(table)}`, sql`insert into ${sql.table(table)} default values`]) {
            await expect(statement.execute(role), table).rejects.toThrow(/permission denied/);
          }
        }
      }
    } finally {
      await admin.destroy();
    }
  });

  it("keep the steps inside the functions from the app role", async () => {
    for (const call of [
      sql`select app.issue_claude_tokens(${randomUUID()}::uuid, ${hash()}, ${hash()}, now())`,
      sql`select app.end_claude_connection(${randomUUID()}::uuid, 'code_reused', now())`,
      sql`select app.take_claude_attempt('register', ${hash()}, now(), 1, interval '1 hour')`,
    ]) {
      await expect(call.execute(app)).rejects.toThrow(/permission denied/);
    }
  });
});
