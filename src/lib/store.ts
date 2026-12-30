import { randomBytes } from "node:crypto";
import { database } from "./database";
import type { GuideContent } from "./guide-model";
import type { SharedGuide } from "./shared-guide";
import { newGuide } from "./guide-template";

export type User = {
  id: number;
  username: string;
  role: "superadmin" | "owner";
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

export async function listOwners() {
  const { rows } = await (await database()).query<{ id: number; username: string; unit: string }>(
    "SELECT id, username, unit FROM ykonos.users WHERE role = 'owner' ORDER BY username"
  );
  return rows;
}

export async function createUnit(number: string) {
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

export async function createOwner(username: string, passwordHash: string, unit: string) {
  const { changes } = await (await database()).query(`
    INSERT INTO ykonos.users (username, "passwordHash", role, unit)
    VALUES ($1, $2, 'owner', $3) ON CONFLICT(username) DO NOTHING
  `, [username, passwordHash, unit]);
  return changes > 0;
}

export async function reassignOwner(id: number, unit: string) {
  const { changes } = await (await database()).query(
    "UPDATE ykonos.users SET unit = $1 WHERE id = $2 AND role = 'owner'", [unit, id]
  );
  return changes > 0;
}

export async function sessionUser(tokenHash: string): Promise<User | null> {
  const { rows } = await (await database()).query<User>(`
    SELECT users.id, username, role, unit FROM ykonos.sessions
    JOIN ykonos.users ON users.id = sessions."userId"
    WHERE "tokenHash" = $1 AND "expiresAt" > $2
  `, [tokenHash, Date.now()]);
  return rows[0] ?? null;
}

export async function loginUser(username: string) {
  const { rows } = await (await database()).query<LoginUser>(`
    SELECT id, username, role, unit, "passwordHash", "failedLogins", "retryAfter"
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

export async function startSession(id: number, tokenHash: string, expiresAt: number) {
  const db = await database();
  await db.query('UPDATE ykonos.users SET "failedLogins" = 0, "retryAfter" = 0 WHERE id = $1', [id]);
  await db.query('DELETE FROM ykonos.sessions WHERE "expiresAt" <= $1', [Date.now()]);
  await db.query('INSERT INTO ykonos.sessions ("tokenHash", "userId", "expiresAt") VALUES ($1, $2, $3)',
    [tokenHash, id, expiresAt]);
}

export async function endSession(tokenHash: string) {
  await (await database()).query('DELETE FROM ykonos.sessions WHERE "tokenHash" = $1', [tokenHash]);
}
