"use client";

import { useEffect, useRef, useState } from "react";
import { accountRoles, isAccountRole, type AccountRole } from "@/lib/account-policy";
import { SelectField } from "./SelectField";

type Props = {
  role?: AccountRole;
  unit?: string | null;
  active?: 0 | 1;
  showActive?: boolean;
  units: { value: string; label: string }[];
};

export function AccountAccessFields({ role: initialRole = "owner", unit, active = 1, showActive = false, units }: Props) {
  const [role, setRole] = useState(initialRole);
  const root = useRef<HTMLDivElement>(null);
  const description = accountRoles.find((option) => option.value === role)?.description;

  useEffect(() => {
    const form = root.current?.closest("form");
    const reset = () => setRole(initialRole);
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [initialRole]);

  return (
    <div ref={root} className="panel-form">
      <SelectField label="Rol" name="role" value={role} options={accountRoles.map(({ value, label }) => ({ value, label }))}
        onChange={(event) => {
          if (isAccountRole(event.currentTarget.value)) setRole(event.currentTarget.value);
        }} required />
      <p className="account-role-description">{description}</p>
      {role === "owner" && (
        <SelectField label="Número de departamento" name="unit" defaultValue={unit ?? ""} required
          options={[{ value: "", label: "Elegí un número", disabled: true }, ...units]} />
      )}
      {showActive && (
        <label className="account-active">
          <input name="active" type="checkbox" defaultChecked={active === 1} />
          Cuenta activa
        </label>
      )}
    </div>
  );
}
