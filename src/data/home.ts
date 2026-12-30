export const homeCards = [
  { section: "inventario", icon: "📦", title: "Inventario" },
  { section: "reglamento", icon: "📋", title: "Reglamento" },
  { section: "edificio", icon: "🏢", title: "Edificio y amenities" },
  { section: "informacion-util", icon: "🏠", title: "Uso del departamento" },
  { section: "contactos", icon: "📞", title: "Contactos" },
  { section: "ubicacion", icon: "📍", title: "Ubicación" }
] as const;

export type GuideSection = typeof homeCards[number]["section"];

export function isGuideSection(value: unknown): value is GuideSection {
  return homeCards.some(({ section }) => section === value);
}

export const sharedSections = ["reglamento", "edificio", "contactos", "ubicacion"] as const;
export type SharedSection = typeof sharedSections[number];

export function isSharedSection(value: unknown): value is SharedSection {
  return sharedSections.some((section) => section === value);
}
