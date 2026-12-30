import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";

const file = new URL("../.env.local", import.meta.url);
const existing = existsSync(file) ? readFileSync(file, "utf8") : "";
const hasUser = /^\s*YKONOS_ADMIN_USER\s*=/m.test(existing);
const hasPassword = /^\s*YKONOS_ADMIN_PASSWORD\s*=/m.test(existing);

if (hasUser !== hasPassword) {
  console.error("Completá YKONOS_ADMIN_USER y YKONOS_ADMIN_PASSWORD en .env.local.");
  process.exitCode = 1;
} else if (hasUser) {
  console.log("Las credenciales locales ya están en .env.local.");
} else {
  const credentials = `YKONOS_ADMIN_USER=admin@ykonos.local\nYKONOS_ADMIN_PASSWORD=${randomBytes(24).toString("base64url")}\n`;
  appendFileSync(file, `${existing && !existing.endsWith("\n") ? "\n" : ""}${credentials}`, { mode: 0o600 });
  console.log("Superadmin local preparado. Consultá YKONOS_ADMIN_USER y YKONOS_ADMIN_PASSWORD en .env.local.");
}
