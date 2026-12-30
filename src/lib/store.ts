import { randomBytes } from "node:crypto";
import { database, type QueryConnection } from "./database";
import type { AccountRole } from "./account-policy";
import { unitNumberPattern, type GuideContent } from "./guide-model";
import type { SharedGuide } from "./shared-guide";
import { newGuide } from "./guide-template";

export type User = {
  id: number;
  username: string;
  role: AccountRole;
  active: 0 | 1;
  unit: string | null;
};

type UnitRow = {
  number: string;
  contents: string;
  revision: number;
  permanent: string;
  rotating: string;
  renewedAt: number;
};

export type LoginUser = User & {
  passwordHash: string;
  failedLogins: number;
  retryAfter: number;
};

export function randomCode() {
  return randomBytes(24).toString("base64url");
}

export async function getUnit(number: string) {
  const { rows } = await (await database()).query<UnitRow>(
    'SELECT number, contents, revision, permanent, rotating, "renewedAt" FROM ykonos.units WHERE number = $1',
    [number]
  );
  if (!rows[0]) return null;
  const { contents, ...unit } = rows[0];
  return { ...unit, content: JSON.parse(contents) as GuideContent };
}

export async function listUnits() {
  const { rows } = await (await database()).query<{ number: string; users: number }>(`
    SELECT units.number, CAST(count(users.id) AS INTEGER) AS users
    FROM ykonos.units LEFT JOIN ykonos.users ON users.unit = units.number
    GROUP BY units.number
    ORDER BY length(rtrim(units.number, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')), units.number
  `);
  return rows;
}

export async function listAccounts() {
  const { rows } = await (await database()).query<User>(
    "SELECT id, username, role, unit, active FROM ykonos.users ORDER BY role DESC, username"
  );
  return rows;
}

export async function createUnit(number: string) {
  if (!unitNumberPattern.test(number)) return false;
  const { changes } = await (await database()).query(`
    INSERT INTO ykonos.units (number, contents, permanent, rotating, "renewedAt")
    VALUES ($1, $2, $3, $4, $5) ON CONFLICT(number) DO NOTHING
  `, [number, JSON.stringify(newGuide()), randomCode(), randomCode(), Date.now()]);
  return changes > 0;
}

export async function saveUnit(number: string, content: GuideContent, revision: number) {
  const { changes } = await (await database()).query(
    "UPDATE ykonos.units SET contents = $1, revision = revision + 1 WHERE number = $2 AND revision = $3",
    [JSON.stringify(content), number, revision]
  );
  return changes > 0;
}

export async function renewUnitLink(number: string) {
  await (await database()).query('UPDATE ykonos.units SET rotating = $1, "renewedAt" = $2 WHERE number = $3',
    [randomCode(), Date.now(), number]);
}

export async function getGuideTemplate() {
  const { rows } = await (await database()).query<{ content: string; revision: number }>(
    "SELECT content, revision FROM ykonos.guide_template WHERE id = 1"
  );
  if (!rows[0]) throw new Error("Falta migrar la plantilla de la guía.");
  return { content: JSON.parse(rows[0].content) as SharedGuide, revision: rows[0].revision };
}

export async function saveGuideTemplate(content: SharedGuide, revision: number) {
  const { changes } = await (await database()).query(
    "UPDATE ykonos.guide_template SET content = $1, revision = revision + 1 WHERE id = 1 AND revision = $2",
    [JSON.stringify(content), revision]
  );
  return changes > 0;
}

export async function sessionUser(tokenHash: string): Promise<User | null> {
  const { rows } = await (await database()).query<User>(`
    SELECT users.id, username, role, unit, active FROM ykonos.sessions
    JOIN ykonos.users ON users.id = sessions."userId"
    WHERE "tokenHash" = $1 AND "expiresAt" > $2 AND users.active = 1
  `, [tokenHash, Date.now()]);
  return rows[0] ?? null;
}

export async function loginUser(username: string) {
  const { rows } = await (await database()).query<LoginUser>(`
    SELECT id, username, role, unit, active, "passwordHash", "failedLogins", "retryAfter"
    FROM ykonos.users WHERE username = $1
  `, [username]);
  return rows[0];
}

export async function recordFailedLogin(id: number, now: number, retryAfter: number) {
  await (await database()).query(`
    UPDATE ykonos.users
    SET "failedLogins" = CASE WHEN "retryAfter" > $1 THEN "failedLogins" + 1 ELSE 1 END,
        "retryAfter" = $2
    WHERE id = $3
  `, [now, retryAfter, id]);
}

export async function startSession(id: number, passwordHash: string, tokenHash: string, expiresAt: number) {
  const db = await database();
  await db.query('UPDATE ykonos.users SET "failedLogins" = 0, "retryAfter" = 0 WHERE id = $1 AND active = 1 AND "passwordHash" = $2',
    [id, passwordHash]);
  await db.query('DELETE FROM ykonos.sessions WHERE "expiresAt" <= $1', [Date.now()]);
  const { changes } = await db.query(`
    INSERT INTO ykonos.sessions ("tokenHash", "userId", "expiresAt")
    SELECT $1, id, $2 FROM ykonos.users WHERE id = $3 AND active = 1 AND "passwordHash" = $4
  `, [tokenHash, expiresAt, id, passwordHash]);
  return changes > 0;
}

export async function endSession(tokenHash: string) {
  await (await database()).query('DELETE FROM ykonos.sessions WHERE "tokenHash" = $1', [tokenHash]);
}

type AccountAccess = { role: AccountRole; unit: string | null; active: 0 | 1 };
type AccountUpdate = "updated" | "unchanged" | "last-admin" | "missing" | "forbidden";

async function lockAccounts(db: QueryConnection, actorId: number) {
  await db.query("UPDATE ykonos.account_guard SET id = id WHERE id = 1");
  const { rows } = await db.query(
    "SELECT id FROM ykonos.users WHERE id = $1 AND role = 'superadmin' AND active = 1", [actorId]
  );
  return rows.length > 0;
}

export async function createAccount(actorId: number, username: string, passwordHash: string, access: AccountAccess) {
  return (await database()).transaction(async (db) => {
    if (!await lockAccounts(db, actorId)) return "forbidden" as const;
    const { changes } = await db.query(`
      INSERT INTO ykonos.users (username, "passwordHash", role, unit, active)
      VALUES ($1, $2, $3, $4, $5) ON CONFLICT(username) DO NOTHING
    `, [username, passwordHash, access.role, access.unit, access.active]);
    return changes > 0 ? "created" as const : "duplicate" as const;
  });
}

export async function updateAccount(actorId: number, targetId: number, access: AccountAccess): Promise<AccountUpdate> {
  return (await database()).transaction(async (db) => {
    if (!await lockAccounts(db, actorId)) return "forbidden";
    const { rows } = await db.query<User>(
      "SELECT id, username, role, unit, active FROM ykonos.users WHERE id = $1", [targetId]
    );
    const target = rows[0];
    if (!target) return "missing";
    if (target.role === access.role && target.unit === access.unit && target.active === access.active) return "unchanged";
    if (target.role === "superadmin" && target.active === 1 && (access.role !== "superadmin" || access.active !== 1)) {
      const remaining = await db.query(
        "SELECT id FROM ykonos.users WHERE role = 'superadmin' AND active = 1 AND id <> $1", [targetId]
      );
      if (remaining.rows.length === 0) return "last-admin";
    }
    await db.query("UPDATE ykonos.users SET role = $1, unit = $2, active = $3 WHERE id = $4",
      [access.role, access.unit, access.active, targetId]);
    await db.query('DELETE FROM ykonos.sessions WHERE "userId" = $1', [targetId]);
    return "updated";
  });
}

export async function resetAccountPassword(actorId: number, targetId: number, passwordHash: string) {
  return (await database()).transaction(async (db) => {
    if (!await lockAccounts(db, actorId)) return false;
    const { changes } = await db.query(`
      UPDATE ykonos.users SET "passwordHash" = $1, "failedLogins" = 0, "retryAfter" = 0 WHERE id = $2
    `, [passwordHash, targetId]);
    if (!changes) return false;
    await db.query('DELETE FROM ykonos.sessions WHERE "userId" = $1', [targetId]);
    return true;
  });
}

export async function exportGuideBackup() {
  return (await database()).transaction(async (db) => {
    const units = await db.query<UnitRow>("SELECT * FROM ykonos.units ORDER BY number");
    const templates = await db.query<{ id: number; content: string; revision: number }>("SELECT * FROM ykonos.guide_template");
    const users = await db.query<User & { passwordHash: string }>(
      'SELECT id, username, role, unit, active, "passwordHash" FROM ykonos.users ORDER BY id'
    );
    return {
      format: "ykonos-guide-backup",
      version: 1,
      createdAt: new Date().toISOString(),
      units: units.rows,
      templates: templates.rows,
      users: users.rows
    };
  }, { readOnly: true });
}
