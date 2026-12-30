"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isSharedSection, type SharedSection } from "@/data/home";
import type { FormResult } from "./actions";
import { requireSuperadmin } from "./auth";
import { sharedGuideGroups } from "./shared-guide";
import { getGuideTemplate, saveGuideTemplate } from "./store";

export async function updateTemplate(section: SharedSection, _: FormResult, data: FormData): Promise<FormResult> {
  await requireSuperadmin();
  if (!isSharedSection(section)) return { error: "Elegí una sección de la plantilla." };

  const current = await getGuideTemplate();
  if (data.get("revision") !== String(current.revision)) {
    return { error: "Otra sesión guardó cambios. Recargá la plantilla para ver la versión más reciente." };
  }

  for (const group of sharedGuideGroups(current.content, section)) {
    for (const field of group.fields) {
      const submitted = data.get(field.name);
      const value = typeof submitted === "string" ? submitted.trim() : "";
      if (typeof submitted !== "string" || value.length > field.max || (!value && !field.optional)) {
        return { error: `Revisá el campo «${field.label}» en ${group.title}.` };
      }
      if (field.phone && value && (!/^\+?[\d ()-]+$/.test(value) || !/^\d{2,15}$/.test(value.replace(/\D/g, "")))) {
        return { error: `Ingresá un número válido en ${group.title}.` };
      }
      field.set(value);
    }
  }

  if (!await saveGuideTemplate(current.content, current.revision)) {
    return { error: "Otra sesión guardó cambios. Recargá la plantilla para ver la versión más reciente." };
  }
  revalidatePath("/admin/plantilla");
  revalidatePath("/[unit]", "page");
  revalidatePath("/[unit]/guia", "page");
  revalidatePath("/[unit]/vista", "page");
  redirect(`/admin/plantilla?seccion=${section}&guardado=1`);
}
