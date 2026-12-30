import { cookies } from "next/headers";
import { secureCookies } from "./auth";
import { matchesCode } from "./credentials";
import { unitPattern } from "./guide-model";
import { getUnit } from "./store";

const GUEST_COOKIE = "ykonos_guest";

export function guestCodeMatches(unit: NonNullable<Awaited<ReturnType<typeof getUnit>>>, code?: string) {
  return matchesCode(code, unit.permanent) || matchesCode(code, unit.rotating);
}

export async function grantGuestAccess(number: string, code: string) {
  const unit = unitPattern.test(number) ? await getUnit(number) : null;
  if (!unit || !guestCodeMatches(unit, code)) return false;
  (await cookies()).set(GUEST_COOKIE, code, {
    httpOnly: true,
    secure: secureCookies,
    sameSite: "lax",
    path: `/${number}/guia`,
    maxAge: 60 * 60 * 24 * 7
  });
  return true;
}

export async function guestUnit(number: string) {
  const unit = unitPattern.test(number) ? await getUnit(number) : null;
  const code = (await cookies()).get(GUEST_COOKIE)?.value;
  return unit && guestCodeMatches(unit, code) ? unit : null;
}
