import type { GuideRule } from "./guide-model";
import type { SharedSection } from "@/data/home";

export type BuildingEntry = { icon: string; title: string; description: string };

export type SharedGuide = {
  rules: GuideRule[];
  building: {
    subtitle: string;
    introLabel: string;
    introTitle: string;
    introDescription: string;
    poolLabel: string;
    poolTitle: string;
    servicesLabel: string;
    servicesTitle: string;
    servicesDescription: string;
    amenitiesIntro: string;
    servicesIntro: string;
    note: string;
    amenities: BuildingEntry[];
    services: BuildingEntry[];
  };
  contacts: { icon: string; name: string; description: string; phone: string; placeholder: string }[];
  emergencies: { icon: string; name: string; number: string }[];
  location: { name: string; street: string; city: string; area: string; reference: string };
};

type FieldOptions = { max?: number; multiline?: boolean; optional?: boolean; phone?: boolean };

function fields<Key extends string>(
  prefix: string,
  target: Record<Key, string>,
  schema: readonly (readonly [Key, string, FieldOptions?])[]
) {
  return schema.map(([key, label, options]) => ({
    name: `${prefix}.${key}`,
    label,
    value: target[key],
    max: options?.max ?? 120,
    multiline: options?.multiline ?? false,
    optional: options?.optional ?? false,
    phone: options?.phone ?? false,
    set(value: string) { target[key] = value; }
  }));
}

const paragraph = { max: 1500, multiline: true };
const phone = { max: 24, phone: true };
const icon = { max: 16 };

export function sharedGuideGroups(template: SharedGuide, section: SharedSection) {
  switch (section) {
    case "reglamento":
      return template.rules.map((rule, index) => ({
        title: `Regla ${index + 1} · ${rule.title}`,
        fields: fields(`rules.${index}`, rule, [["title", "Título"], ["description", "Descripción", paragraph]])
      }));
    case "edificio": {
      const building = template.building;
      const entries = (key: "amenities" | "services", title: string) => building[key].map((entry, index) => ({
        title: `${title} · ${entry.title}`,
        fields: fields(`${key}.${index}`, entry, [["icon", "Ícono", icon], ["title", "Nombre"], ["description", "Descripción", paragraph]])
      }));
      return [
        { title: "Presentación del edificio", fields: fields("building", building, [
          ["subtitle", "Subtítulo", paragraph], ["introLabel", "Etiqueta"], ["introTitle", "Título"],
          ["introDescription", "Descripción", paragraph]
        ]) },
        { title: "Piscina", fields: fields("building", building, [["poolLabel", "Etiqueta"], ["poolTitle", "Título"]]) },
        { title: "Amenities", fields: fields("building", building, [["amenitiesIntro", "Introducción", paragraph]]) },
        ...entries("amenities", "Amenity"),
        { title: "Servicios", fields: fields("building", building, [
          ["servicesLabel", "Etiqueta"], ["servicesTitle", "Título"], ["servicesDescription", "Descripción", paragraph],
          ["servicesIntro", "Introducción de la lista", paragraph], ["note", "Nota al pie", paragraph]
        ]) },
        ...entries("services", "Servicio")
      ];
    }
    case "contactos":
      return [
        ...template.contacts.map((contact, index) => ({
          title: contact.name,
          fields: fields(`contacts.${index}`, contact, [
            ["icon", "Ícono", icon], ["name", "Nombre"], ["description", "Descripción", paragraph],
            ["phone", "Teléfono / WhatsApp", { ...phone, optional: true }], ["placeholder", "Texto si falta el teléfono", { optional: true }]
          ])
        })),
        ...template.emergencies.map((contact, index) => ({
          title: `Emergencias · ${contact.name}`,
          fields: fields(`emergencies.${index}`, contact, [["icon", "Ícono", icon], ["name", "Nombre"], ["number", "Número", phone]])
        }))
      ];
    case "ubicacion":
      return [{ title: "Dirección y mapa", fields: fields("location", template.location, [
        ["name", "Nombre del edificio"], ["street", "Calle y altura o esquina"], ["city", "Ciudad y provincia"],
        ["area", "Zona"], ["reference", "Referencia"]
      ]) }];
  }
}
