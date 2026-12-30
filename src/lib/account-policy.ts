export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export function isAccountEmail(value: string) {
  return value.length <= EMAIL_MAX_LENGTH &&
    /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(value);
}

export function isAccountPassword(value: string) {
  return value.length >= PASSWORD_MIN_LENGTH && value.length <= PASSWORD_MAX_LENGTH;
}

export const accountRoles = [
  { value: "owner", label: "Dueño", description: "Edita la guía y los enlaces de un departamento." },
  { value: "superadmin", label: "Superadmin", description: "Administra todos los departamentos, las cuentas y la plantilla." }
] as const;

export type AccountRole = typeof accountRoles[number]["value"];

export function isAccountRole(value: unknown): value is AccountRole {
  return accountRoles.some((role) => role.value === value);
}
