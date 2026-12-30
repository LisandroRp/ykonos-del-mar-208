"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { requireSuperadmin, requireUnitUser, signIn, signOut } from "./auth";
import { hashPassword } from "./credentials";
import { isAccountEmail, isAccountPassword, PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from "./account-policy";
import { guideFields, scheduleFields, timePattern, unitPattern, type GuideContent, type InventoryGroup, type GuideRule } from "./guide-model";
import { createOwner, createUnit, getUnit, reassignOwner, renewUnitLink, saveUnit } from "./store";

const passwordError = `La contraseña debe tener de ${PASSWORD_MIN_LENGTH} a ${PASSWORD_MAX_LENGTH} caracteres.`;

export type FormResult = { error?: string; message?: string; revision?: number };
const read = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

export async function login(_: FormResult, form: FormData): Promise<FormResult> {
  const username = read(form, "username").trim().toLowerCase();
  const password = read(form, "password");
  if (!isAccountEmail(username)) return { error: "Ingresá un correo electrónico válido." };
  if (!isAccountPassword(password)) return { error: passwordError };
  const user = await signIn(username, password);
  if (!user) return { error: "Correo o contraseña incorrectos. Si hiciste varios intentos, esperá diez minutos." };
  const requested = read(form, "unit");
  redirect(user.unit ? `/${user.unit}` : unitPattern.test(requested) && await getUnit(requested) ? `/${requested}` : "/admin");
}

export async function logout() {
  await signOut();
  redirect("/login");
}

export async function addUnit(_: FormResult, form: FormData): Promise<FormResult> {
  await requireSuperadmin();
  const number = read(form, "number").trim().toUpperCase();
  if (!unitPattern.test(number)) return { error: "Ingresá hasta seis dígitos y, si corresponde, una letra al final." };
  if (!await createUnit(number)) return { error: "Ese departamento ya existe." };
  revalidatePath("/admin");
  redirect(`/${number}`);
}

export async function addOwner(_: FormResult, form: FormData): Promise<FormResult> {
  await requireSuperadmin();
  const username = read(form, "username").trim().toLowerCase();
  const password = read(form, "password");
  const unit = read(form, "unit");
  if (!isAccountEmail(username)) return { error: "Ingresá un correo electrónico válido." };
  if (!isAccountPassword(password)) return { error: passwordError };
  if (!unitPattern.test(unit) || !await getUnit(unit)) return { error: "Elegí un departamento de la lista." };

  const created = await createOwner(username, hashPassword(password), unit);
  if (!created) return { error: "Ya existe una cuenta con ese correo." };
  revalidatePath("/admin");
  return { message: `Cuenta creada para el departamento ${unit}.` };
}

export async function assignOwner(id: number, _: FormResult, form: FormData): Promise<FormResult> {
  await requireSuperadmin();
  const unit = read(form, "unit");
  if (!unitPattern.test(unit) || !await getUnit(unit)) return { error: "Elegí un departamento de la lista." };
  const assigned = await reassignOwner(id, unit);
  if (!assigned) return { error: "La cuenta ya no está disponible." };
  revalidatePath("/admin");
  return { message: `Departamento ${unit} asignado.` };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function boundedText(value: unknown, max: number) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new Error("Completá los campos de las reglas, categorías y artículos agregados.");
  }
  return value.trim();
}

function parseRules(raw: string): GuideRule[] {
  const rules: unknown = JSON.parse(raw);
  if (!Array.isArray(rules) || rules.length > 40) throw new Error("Podés agregar hasta 40 reglas.");
  return rules.map((rule: unknown) => {
    if (!isRecord(rule)) throw new Error("Revisá las reglas del departamento.");
    return { title: boundedText(rule.title, 120), description: boundedText(rule.description, 1500) };
  });
}

function parseInventory(raw: string): InventoryGroup[] {
  const groups: unknown = JSON.parse(raw);
  if (!Array.isArray(groups) || groups.length > 40) throw new Error("Podés agregar hasta 40 categorías.");
  const ids = new Set<string>();
  return groups.map((group: unknown) => {
    if (!isRecord(group) || !Array.isArray(group.items) || group.items.length > 100) {
      throw new Error("Cada categoría puede tener hasta 100 artículos.");
    }
    let id = typeof group.id === "string" && /^[a-z0-9-]{1,64}$/.test(group.id) ? group.id : randomUUID();
    if (ids.has(id)) id = randomUUID();
    ids.add(id);
    return {
      id,
      category: boundedText(group.category, 120),
      items: group.items.map((item: unknown) => {
        if (!isRecord(item)) throw new Error("Revisá los artículos del inventario.");
        const quantity = Number(item.quantity);
        if ((typeof item.quantity !== "number" && typeof item.quantity !== "string") ||
            item.quantity === "" || !Number.isInteger(quantity) || quantity < 1 || quantity > 9999) {
          throw new Error("La cantidad de cada artículo debe ser un número entero entre 1 y 9999.");
        }
        return { name: boundedText(item.name, 160), quantity };
      })
    };
  });
}

export async function updateGuide(number: string, previous: FormResult, form: FormData): Promise<FormResult> {
  const fail = (error: string): FormResult => ({ error, revision: previous.revision });
  await requireUnitUser(number);
  const apartment = unitPattern.test(number) ? await getUnit(number) : null;
  if (!apartment) notFound();
  const revision = Number(read(form, "revision"));
  if (!read(form, "revision") || !Number.isSafeInteger(revision) || revision < 0) {
    return fail("Volvé a abrir el editor para guardar los cambios.");
  }
  const fields = Object.keys(guideFields) as (keyof typeof guideFields)[];
  const values = Object.fromEntries(fields.map((key) => [key, read(form, key).trim()])) as Omit<GuideContent, "rules" | "inventory">;
  for (const key of fields) {
    if (values[key].length > guideFields[key].max) return fail(`Revisá la longitud del campo ${guideFields[key].label}.`);
  }
  for (const key of scheduleFields) {
    const value = values[key];
    if (value && value !== apartment.content[key] && !timePattern.test(value)) {
      return fail(`Ingresá un horario válido para ${key === "checkIn" ? "el check-in" : "el check-out"} (HH:mm).`);
    }
  }
  if (values.ownerPhone && !/^\+?[\d ()-]+$/.test(values.ownerPhone)) {
    return fail("Ingresá un teléfono válido con su código de país.");
  }
  if (values.ownerPhone) {
    const digits = values.ownerPhone.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15 || !values.ownerName) {
      return fail("Completá el nombre del contacto y un teléfono de 7 a 15 dígitos.");
    }
  }

  let rules: GuideRule[];
  let inventory: InventoryGroup[];
  try {
    rules = parseRules(read(form, "rules"));
    inventory = parseInventory(read(form, "inventory"));
  } catch (error) {
    return fail(error instanceof SyntaxError || !(error instanceof Error) ? "Revisá las reglas y el inventario." : error.message);
  }
  if (!await saveUnit(number, { ...values, rules, inventory }, revision)) {
    return fail("Otra sesión guardó cambios. Recargá el editor para ver la versión más reciente.");
  }
  revalidatePath(`/${number}/vista`);
  revalidatePath(`/${number}/guia`);
  return { message: "Cambios guardados.", revision: revision + 1 };
}

export async function rotateGuestLink(number: string) {
  await requireUnitUser(number);
  if (!unitPattern.test(number) || !await getUnit(number)) notFound();
  await renewUnitLink(number);
  revalidatePath(`/${number}`);
  revalidatePath(`/${number}/guia`);
  redirect(`/${number}?tab=enlaces&renovado=1`);
}
