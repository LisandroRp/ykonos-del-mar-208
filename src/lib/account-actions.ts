"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormResult } from "./actions";
import { isAccountEmail, isAccountPassword, isAccountRole, PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from "./account-policy";
import { requireSuperadmin } from "./auth";
import { hashPassword } from "./credentials";
import { unitPattern } from "./guide-model";
import { createAccount, getUnit, resetAccountPassword, updateAccount } from "./store";

const passwordError = `La contraseña debe tener de ${PASSWORD_MIN_LENGTH} a ${PASSWORD_MAX_LENGTH} caracteres.`;

function text(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

async function accountAccess(form: FormData, active: 0 | 1) {
  const role = text(form, "role");
  if (!isAccountRole(role)) return null;
  if (role === "superadmin") return { role, unit: null, active };
  const unit = text(form, "unit");
  if (!unitPattern.test(unit) || !await getUnit(unit)) return null;
  return { role, unit, active };
}

export async function addAccount(_: FormResult, form: FormData): Promise<FormResult> {
  const actor = await requireSuperadmin();
  const username = text(form, "username").trim().toLowerCase();
  const password = text(form, "password");
  if (!isAccountEmail(username)) return { error: "Ingresá un correo electrónico válido." };
  if (!isAccountPassword(password)) return { error: passwordError };
  const access = await accountAccess(form, 1);
  if (!access) return { error: "Elegí un rol y, para un dueño, un departamento válido." };

  const result = await createAccount(actor.id, username, hashPassword(password), access);
  if (result === "forbidden") return { error: "Tu cuenta ya no tiene permiso para crear usuarios." };
  if (result === "duplicate") return { error: "Ya existe una cuenta con ese correo." };
  revalidatePath("/admin");
  return { message: access.role === "superadmin" ? "Cuenta de superadmin creada." : `Cuenta creada para el departamento ${access.unit}.` };
}

export async function editAccount(id: number, _: FormResult, form: FormData): Promise<FormResult> {
  const actor = await requireSuperadmin();
  if (!Number.isSafeInteger(id) || id < 1) return { error: "La cuenta no está disponible." };
  const access = await accountAccess(form, form.get("active") === "on" ? 1 : 0);
  if (!access) return { error: "Elegí un rol y, para un dueño, un departamento válido." };
  const result = await updateAccount(actor.id, id, access);
  if (result === "forbidden") return { error: "Tu cuenta ya no tiene permiso para administrar usuarios." };
  if (result === "missing") return { error: "La cuenta ya no está disponible." };
  if (result === "last-admin") return { error: "Debe quedar al menos un superadmin activo. Creá o activá otro antes de cambiar esta cuenta." };
  revalidatePath("/admin");
  if (id === actor.id && result === "updated") redirect("/login");
  return { message: result === "unchanged" ? "Los permisos ya estaban actualizados." : "Permisos actualizados. Se cerraron las sesiones de esa cuenta." };
}

export async function changeAccountPassword(id: number, _: FormResult, form: FormData): Promise<FormResult> {
  const actor = await requireSuperadmin();
  const password = text(form, "password");
  if (!Number.isSafeInteger(id) || id < 1) return { error: "La cuenta no está disponible." };
  if (!isAccountPassword(password)) return { error: passwordError };
  if (password !== text(form, "confirmation")) return { error: "Las contraseñas no coinciden." };
  if (!await resetAccountPassword(actor.id, id, hashPassword(password))) {
    return { error: "La cuenta no está disponible o tus permisos cambiaron." };
  }
  revalidatePath("/admin");
  if (id === actor.id) redirect("/login");
  return { message: "Contraseña cambiada. Se cerraron las sesiones de esa cuenta." };
}
