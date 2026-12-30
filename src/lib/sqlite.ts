import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { defaultSharedGuide, original208 } from "./guide-template";
import { hashPassword } from "./credentials";
import { isAccountEmail, isAccountPassword, PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from "./account-policy";

let connection: DatabaseSync | undefined;

function randomCode() {
  return randomBytes(24).toString("base64url");
}

export function sqliteDb() {
  if (connection) return connection;
  const path = resolve(process.env.YKONOS_DB_PATH ?? ".ykonos-local/guide.sqlite");
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const database = new DatabaseSync(path);
  try {
    database.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA foreign_keys = ON;
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS units (
        number TEXT PRIMARY KEY,
        contents TEXT NOT NULL,
        revision INTEGER NOT NULL DEFAULT 0,
        permanent TEXT NOT NULL UNIQUE,
        rotating TEXT NOT NULL UNIQUE,
        renewedAt INTEGER NOT NULL
      ) STRICT;

      CREATE TABLE IF NOT EXISTS guide_template (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        content TEXT NOT NULL,
        revision INTEGER NOT NULL DEFAULT 0
      ) STRICT;

      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        passwordHash TEXT NOT NULL,
        role TEXT NOT NULL,
        unit TEXT REFERENCES units(number),
        failedLogins INTEGER NOT NULL DEFAULT 0,
        retryAfter INTEGER NOT NULL DEFAULT 0,
        CHECK ((role = 'superadmin' AND unit IS NULL) OR (role = 'owner' AND unit IS NOT NULL))
      ) STRICT;

      CREATE TABLE IF NOT EXISTS account_guard (
        id INTEGER PRIMARY KEY CHECK (id = 1)
      ) STRICT;

      CREATE TABLE IF NOT EXISTS sessions (
        tokenHash TEXT PRIMARY KEY,
        userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expiresAt INTEGER NOT NULL
      ) STRICT;
    `);
    database.exec("BEGIN IMMEDIATE");
    const columns = database.prepare("PRAGMA table_info(users)").all();
    if (!columns.some((column) => column.name === "active")) {
      database.exec("ALTER TABLE users ADD COLUMN active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))");
    }
    database.exec("DROP INDEX IF EXISTS only_one_superadmin");
    database.prepare("INSERT INTO account_guard (id) VALUES (1) ON CONFLICT(id) DO NOTHING").run();
    database.prepare(`
      INSERT INTO units (number, contents, permanent, rotating, renewedAt)
      VALUES (?, ?, ?, ?, ?) ON CONFLICT(number) DO NOTHING
    `).run("208", JSON.stringify(original208()), randomCode(), randomCode(), Date.now());

    database.prepare("INSERT INTO guide_template (id, content) VALUES (1, ?) ON CONFLICT(id) DO NOTHING")
      .run(JSON.stringify(defaultSharedGuide()));

    const admin = database.prepare("SELECT id FROM users WHERE role = 'superadmin'").get();
    const username = process.env.YKONOS_ADMIN_USER?.trim().toLowerCase();
    const password = process.env.YKONOS_ADMIN_PASSWORD;
    if (!admin && (username || password)) {
      if (!username || !isAccountEmail(username) || !password || !isAccountPassword(password)) {
        throw new Error(`Configurá YKONOS_ADMIN_USER con un correo y una YKONOS_ADMIN_PASSWORD de ${PASSWORD_MIN_LENGTH} a ${PASSWORD_MAX_LENGTH} caracteres.`);
      }
      database.prepare("INSERT INTO users (username, passwordHash, role) VALUES (?, ?, 'superadmin')")
        .run(username, hashPassword(password));
    }
    database.exec("COMMIT");
  } catch (error) {
    database.close();
    throw error;
  }
  connection = database;
  return database;
}
