export type InventoryGroup = {
  id: string;
  category: string;
  items: { name: string; quantity: number }[];
};

export type GuideRule = { title: string; description: string };
export type InfoSection = { icon: string; title: string; items: string[] };

export type GuideContact = {
  icon: string;
  name: string;
  description: string;
  placeholder?: string;
  actions?: { kind: string; label: string; href: string }[];
};

export type GuideContent = {
  wifiName: string;
  wifiPassword: string;
  television: string;
  appliances: string;
  parking: string;
  checkIn: string;
  checkOut: string;
  ownerName: string;
  ownerPhone: string;
  ownerNote: string;
  rules: GuideRule[];
  inventory: InventoryGroup[];
};

export const guideFields = {
  wifiName: { label: "Red Wi-Fi", max: 120 },
  wifiPassword: { label: "Contraseña Wi-Fi", max: 120 },
  television: { label: "TV", max: 1500 },
  appliances: { label: "Electrodomésticos", max: 1500 },
  parking: { label: "Estacionamiento", max: 1500 },
  checkIn: { label: "Horario de check-in", max: 150 },
  checkOut: { label: "Horario de check-out", max: 150 },
  ownerName: { label: "Nombre del contacto", max: 120 },
  ownerPhone: { label: "Teléfono / WhatsApp", max: 24 },
  ownerNote: { label: "Nota para huéspedes", max: 500 }
} as const;

export const scheduleFields = ["checkIn", "checkOut"] as const;
export const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export const unitPattern = /^\d{1,6}[A-Z]?$/;
export const unitNumberPattern = /^\d{1,6}$/;
