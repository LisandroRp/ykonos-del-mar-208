"use client";

import { unitNumberPattern } from "@/lib/guide-model";

export function UnitNumberField() {
  return (
    <label>Número de departamento
      <input name="number" type="text" inputMode="numeric" autoComplete="off"
        placeholder="Ej. 309" pattern={unitNumberPattern.source} maxLength={6} required
        onChange={(event) => {
          event.currentTarget.value = event.currentTarget.value.replace(/\D/g, "");
        }} />
    </label>
  );
}
