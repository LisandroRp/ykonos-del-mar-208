import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

const root = new URL("../", import.meta.url);
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL(`src/${specifier.slice(2)}.ts`, root).href, context);
    }
    if (context.parentURL?.startsWith(new URL("src/", root).href) && specifier.startsWith("./") && !specifier.endsWith(".ts")) {
      return nextResolve(specifier + ".ts", context);
    }
    return nextResolve(specifier, context);
  }
});

const directory = mkdtempSync(join(tmpdir(), "ykonos-accounts-"));
process.env.DATABASE_URL = "";
process.env.YKONOS_DB_PATH = join(directory, "legacy.sqlite");
const { hashPassword, checkPassword } = await import("../src/lib/credentials.ts");
const adminHash = hashPassword("TestOnly208!");
const legacy = new DatabaseSync(process.env.YKONOS_DB_PATH);
legacy.exec(`
  CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    passwordHash TEXT NOT NULL,
    role TEXT NOT NULL,
    unit TEXT,
    failedLogins INTEGER NOT NULL DEFAULT 0,
    retryAfter INTEGER NOT NULL DEFAULT 0,
    CHECK ((role = 'superadmin' AND unit IS NULL) OR (role = 'owner' AND unit IS NOT NULL))
  ) STRICT;
  CREATE UNIQUE INDEX only_one_superadmin ON users(role) WHERE role = 'superadmin';
`);
legacy.prepare("INSERT INTO users (username, passwordHash, role) VALUES (?, ?, 'superadmin')")
  .run("admin@example.com", adminHash);
legacy.close();

const store = await import("../src/lib/store.ts");
const { database } = await import("../src/lib/database.ts");
const { sqliteDb } = await import("../src/lib/sqlite.ts");
let secondAdmin;
let owner;
const ownerHash = hashPassword("Owner208!");
const future = Date.now() + 60000;

test("account management preserves existing data and enforces permissions", async (t) => {
  try {
    await t.test("legacy accounts remain active and a second superadmin can be created", async () => {
      const [first] = await store.listAccounts();
      assert.equal(first.username, "admin@example.com");
      assert.equal(first.active, 1);
      assert((await store.getUnit("208")).content.inventory.length > 0);
      assert.equal(await store.createAccount(first.id, "second@example.com", adminHash,
        { role: "superadmin", unit: null, active: 1 }), "created");
      secondAdmin = (await store.listAccounts()).find(({ username }) => username === "second@example.com");
      assert.equal(await store.createAccount(first.id, "owner@example.com", ownerHash,
        { role: "owner", unit: "208", active: 1 }), "created");
      owner = (await store.listAccounts()).find(({ role }) => role === "owner");
      assert.equal(await store.createAccount(owner.id, "forbidden@example.com", adminHash,
        { role: "superadmin", unit: null, active: 1 }), "forbidden");
      assert.equal(await store.createAccount(first.id, "second@example.com", adminHash,
        { role: "owner", unit: "208", active: 1 }), "duplicate");
    });

    await t.test("new departments accept digits and reject letters or number notation", async () => {
      for (const number of ["208A", "A208", "1e3", "+208", "-208", "20.8", "1234567", ""]) {
        assert.equal(await store.createUnit(number), false, number);
        assert.equal(await store.getUnit(number), null, number);
      }
      assert.equal(await store.createUnit("309"), true);
      assert.equal((await store.getUnit("309")).number, "309");
      assert.equal(await store.createUnit("309"), false);
    });

    await t.test("concurrent demotions preserve one active superadmin", async () => {
      const first = (await store.listAccounts()).find(({ username }) => username === "admin@example.com");
      const results = await Promise.all([
        store.updateAccount(first.id, first.id, { role: "owner", unit: "208", active: 1 }),
        store.updateAccount(secondAdmin.id, secondAdmin.id, { role: "owner", unit: "208", active: 1 })
      ]);
      assert.equal(results.filter((result) => result === "updated").length, 1);
      assert.equal(results.filter((result) => result === "last-admin").length, 1);
      assert.equal((await store.listAccounts()).filter(({ role, active }) => role === "superadmin" && active === 1).length, 1);
      assert.equal(await store.updateAccount(secondAdmin.id, secondAdmin.id,
        { role: "superadmin", unit: null, active: 0 }), "last-admin");
      assert.equal(await store.createAccount(first.id, "forbidden@example.com", adminHash,
        { role: "superadmin", unit: null, active: 1 }), "forbidden");
    });

    await t.test("deactivation revokes sessions and prevents new sessions", async () => {
      assert.equal(await store.startSession(owner.id, ownerHash, "session-one", future), true);
      assert.equal((await store.sessionUser("session-one")).id, owner.id);
      assert.equal(await store.updateAccount(secondAdmin.id, owner.id,
        { role: "owner", unit: "208", active: 0 }), "updated");
      assert.equal(await store.sessionUser("session-one"), null);
      assert.equal((await store.loginUser(owner.username)).active, 0);
      assert.equal(await store.startSession(owner.id, ownerHash, "disabled-session", future), false);
      assert.equal(await store.updateAccount(secondAdmin.id, owner.id,
        { role: "owner", unit: "208", active: 1 }), "updated");
    });

    await t.test("password resets invalidate existing sessions and in-flight old-password logins", async () => {
      const newHash = hashPassword("NewPassword208!");
      assert.equal(await store.startSession(owner.id, ownerHash, "session-two", future), true);
      assert.equal(await store.resetAccountPassword(secondAdmin.id, owner.id, newHash), true);
      assert.equal(await store.sessionUser("session-two"), null);
      assert.equal(await store.startSession(owner.id, ownerHash, "stale-password", future), false);
      assert.equal(await store.startSession(owner.id, newHash, "session-three", future), true);
      assert(checkPassword("NewPassword208!", (await store.loginUser(owner.username)).passwordHash));
      assert.equal(await store.resetAccountPassword(owner.id, secondAdmin.id, ownerHash), false);
      assert.equal(await store.updateAccount(secondAdmin.id, owner.id,
        { role: "superadmin", unit: null, active: 1 }), "updated");
      assert.equal(await store.sessionUser("session-three"), null);
    });

    await t.test("backups include accounts and guides, and failed transactions roll back", async () => {
      const backup = await store.exportGuideBackup();
      assert.equal(backup.format, "ykonos-guide-backup");
      assert.equal(backup.units[0].number, "208");
      assert.equal(backup.templates.length, 1);
      assert(backup.users.every(({ passwordHash }) => typeof passwordHash === "string"));
      assert.equal("sessions" in backup, false);
      const db = await database();
      await assert.rejects(db.transaction(async (tx) => {
        await tx.query("UPDATE ykonos.users SET username = $1 WHERE id = $2", ["rolled-back@example.com", owner.id]);
        throw new Error("Rollback test");
      }), /Rollback test/);
      assert.equal((await store.listAccounts()).find(({ id }) => id === owner.id).username, "owner@example.com");
    });
  } finally {
    sqliteDb().close();
    rmSync(directory, { recursive: true, force: true });
  }
});
