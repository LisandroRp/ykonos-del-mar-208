import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { checkPassword, digest } from "./credentials";
import { endSession, loginUser, randomCode, recordFailedLogin, sessionUser, startSession, type User } from "./store";

const COOKIE = "ykonos_admin";
const SESSION_SECONDS = 60 * 60 * 12;
const RETRY_WINDOW = 10 * 60 * 1000;

export const secureCookies = process.env.NODE_ENV === "production" &&
  process.env.YKONOS_LOCAL_HTTP !== "1";

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  return sessionUser(digest(token));
}

export function canEdit(user: User, unit: string) {
  return user.role === "superadmin" || user.unit === unit;
}

export async function requireUnitUser(unit: string) {
  const user = await currentUser();
  if (!user) redirect(`/login?depto=${encodeURIComponent(unit)}`);
  if (!canEdit(user, unit)) notFound();
  return user;
}

export async function requireSuperadmin() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== "superadmin") notFound();
  return user;
}

export async function signIn(username: string, password: string) {
  const user = await loginUser(username);
  const now = Date.now();
  if (user && user.retryAfter > now && user.failedLogins >= 6) return null;
  const valid = checkPassword(password, user?.passwordHash);
  if (!user || user.active !== 1) return null;
  if (!valid) {
    await recordFailedLogin(user.id, now, now + RETRY_WINDOW);
    return null;
  }

  const token = randomCode();
  const created = await startSession(user.id, user.passwordHash, digest(token), now + SESSION_SECONDS * 1000);
  if (!created) return null;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: secureCookies,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS
  });
  return user;
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await endSession(digest(token));
  jar.delete(COOKIE);
}
