import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import nextEnv from "@next/env";
import postgres from "postgres";

nextEnv.loadEnvConfig(process.cwd());
if (!process.env.DATABASE_URL) throw new Error("Configurá DATABASE_URL en .env.local.");

const sourcePath = resolve(process.env.YKONOS_DB_PATH ?? ".ykonos-local/guide.sqlite");
const source = new DatabaseSync(sourcePath, { readOnly: true });
const sql = postgres(process.env.DATABASE_URL, {
  ssl: {
    ca: readFileSync(new URL("../database/supabase-ca.crt", import.meta.url), "utf8"),
    rejectUnauthorized: true
  },
  prepare: false,
  max: 1,
  connect_timeout: 15,
  onnotice: () => {}
});

try {
  const backupDir = resolve(dirname(sourcePath), "backups");
  mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  const snapshotPath = resolve(backupDir, `before-supabase-${Date.now()}.sqlite`);
  await backup(source, snapshotPath);
  source.close();
  const snapshot = new DatabaseSync(snapshotPath, { readOnly: true });
  let data;
  try {
    data = {
      units: snapshot.prepare("SELECT * FROM units ORDER BY number").all(),
      template: snapshot.prepare("SELECT * FROM guide_template ORDER BY id").all(),
      users: snapshot.prepare("SELECT * FROM users ORDER BY id").all()
    };
  } finally {
    snapshot.close();
  }
  if (data.users.filter(({ role, active }) => role === "superadmin" && (active ?? 1) === 1).length < 1 || data.template.length !== 1) {
    throw new Error("La base local debe tener al menos un superadmin activo y una plantilla antes de migrar.");
  }
  const canonicalData = {
    ...data,
    users: data.users.map(({ active, ...user }) => active === undefined || active === 1 ? user : { ...user, active })
  };
  const checksum = createHash("sha256").update(JSON.stringify(canonicalData)).digest("hex");
  const schema = readFileSync(new URL("../database/schema.sql", import.meta.url), "utf8");

  const imported = await sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(208, 1)`;
    await tx.unsafe(schema).simple();
    await tx.unsafe(readFileSync(new URL("../database/account-management.sql", import.meta.url), "utf8")).simple();
    const [previous] = await tx`SELECT checksum FROM ykonos.imports WHERE name = 'sqlite-v1'`;
    if (previous) {
      if (previous.checksum !== checksum) throw new Error("La importación ya se hizo con otra versión local. No se sobrescribieron los datos de Supabase.");
      return false;
    }
    const [existing] = await tx`
      SELECT (SELECT count(*) FROM ykonos.units) +
             (SELECT count(*) FROM ykonos.users) +
             (SELECT count(*) FROM ykonos.guide_template) AS rows
    `;
    if (Number(existing.rows) > 0) throw new Error("El esquema ykonos ya contiene datos. No se sobrescribió su contenido.");

    for (const unit of data.units) {
      await tx`
        INSERT INTO ykonos.units (number, contents, revision, permanent, rotating, "renewedAt")
        VALUES (${unit.number}, ${unit.contents}, ${unit.revision}, ${unit.permanent}, ${unit.rotating}, ${unit.renewedAt})
      `;
    }
    for (const template of data.template) {
      await tx`INSERT INTO ykonos.guide_template (id, content, revision) VALUES (${template.id}, ${template.content}, ${template.revision})`;
    }
    for (const user of data.users) {
      await tx`
        INSERT INTO ykonos.users (id, username, "passwordHash", role, unit, active)
        VALUES (${user.id}, ${user.username}, ${user.passwordHash}, ${user.role}, ${user.unit}, ${user.active ?? 1})
      `;
    }
    await tx`
      SELECT setval(pg_get_serial_sequence('ykonos.users', 'id'),
        (SELECT max(id) FROM ykonos.users), true)
    `;
    await tx`INSERT INTO ykonos.imports (name, checksum) VALUES ('sqlite-v1', ${checksum})`;
    return true;
  });

  const [summary] = await sql`
    SELECT (SELECT count(*)::integer FROM ykonos.units) AS departments,
           (SELECT count(*)::integer FROM ykonos.users) AS users,
           (SELECT count(*)::integer FROM ykonos.guide_template) AS templates,
           pg_size_pretty((SELECT sum(pg_total_relation_size(c.oid))::bigint
             FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'ykonos' AND c.relkind = 'r')) AS size
  `;
  console.log(imported ? "Migración completada." : "Esta base local ya fue importada. Se conservaron los datos de Supabase.");
  console.log(summary);
} catch (error) {
  console.error("No se completó la migración.", error instanceof Error ? error.message : "Error de conexión.");
  process.exitCode = 1;
} finally {
  if (source.isOpen) source.close();
  await sql.end({ timeout: 5 });
}
