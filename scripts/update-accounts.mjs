import { readFileSync } from "node:fs";
import nextEnv from "@next/env";
import postgres from "postgres";

nextEnv.loadEnvConfig(process.cwd());
if (!process.env.DATABASE_URL) throw new Error("Configurá DATABASE_URL en .env.local.");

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
  await sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(208, 2)`;
    await tx.unsafe(readFileSync(new URL("../database/account-management.sql", import.meta.url), "utf8")).simple();
  });
  console.log("Esquema de cuentas actualizado. Las cuentas existentes permanecen activas.");
} catch (error) {
  console.error("No se completó la actualización.", error instanceof Error ? error.message : "Error de conexión.");
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
