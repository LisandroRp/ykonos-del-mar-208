import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
}

export function checkPassword(password: string, hash?: string) {
  const [salt, digest] = hash?.split(":") ?? ["0".repeat(32), "0".repeat(64)];
  const matches = timingSafeEqual(scryptSync(password, salt, 32), Buffer.from(digest, "hex"));
  return Boolean(hash) && matches;
}

export function digest(value: string) {
  return createHash("sha256").update(value).digest("base64url");
}

export function matchesCode(candidate: string | undefined, expected: string) {
  return Boolean(candidate && /^[\w-]{32,43}$/.test(candidate) &&
    candidate.length === expected.length &&
    timingSafeEqual(Buffer.from(candidate), Buffer.from(expected)));
}
