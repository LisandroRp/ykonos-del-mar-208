import type { GuideContent, GuideContact, InfoSection } from "@/lib/guide-model";
import { getGuideTemplate } from "@/lib/store";
import { BuildingSection } from "./BuildingSection";
import { ContactsSection } from "./ContactsSection";
import { GuideHome } from "./GuideHome";
import { InventorySection } from "./InventorySection";
import { LocationSection } from "./LocationSection";
import { RulesSection } from "./RulesSection";
import { UsefulInfoSection } from "./UsefulInfoSection";

type Props = { unit: string; content: GuideContent; homeHref: string; section?: string | string[] };

export async function Guide({ unit, content, homeHref, section }: Props) {
  const lines = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);
  const usefulInfo: InfoSection[] = [
    { icon: "📶", title: "Wi-Fi", items: [`Red: ${content.wifiName || "a confirmar"}`, `Contraseña: ${content.wifiPassword || "a confirmar"}`] },
    { icon: "📺", title: "TV", items: lines(content.television) },
    { icon: "🔌", title: "Electrodomésticos", items: lines(content.appliances) },
    { icon: "🚗", title: "Estacionamiento", items: lines(content.parking) },
    { icon: "🕒", title: "Check-in / check-out", items: [`Check-in: ${content.checkIn || "a confirmar"}`, `Check-out: ${content.checkOut || "a confirmar"}`] }
  ].filter((entry) => entry.items.length);

  const template = (await getGuideTemplate()).content;
  const contacts: GuideContact[] = template.contacts.map(({ phone, placeholder, ...contact }) => ({
    ...contact,
    placeholder: phone ? undefined : placeholder,
    actions: contactActions(phone)
  }));
  if (content.ownerName) {
    contacts.unshift({
      name: content.ownerName, icon: "👤", description: content.ownerNote, actions: contactActions(content.ownerPhone)
    });
  }
  const rules = [...template.rules, ...content.rules];
  const inventory = content.inventory.filter((group) => group.items.length > 0);

  let view;
  switch (section) {
    case "edificio":
      view = <BuildingSection homeHref={homeHref} building={template.building} />;
      break;
    case "contactos":
      view = <ContactsSection homeHref={homeHref} contacts={contacts} emergencies={template.emergencies} />;
      break;
    case "informacion-util":
      view = <UsefulInfoSection homeHref={homeHref} usefulInfo={usefulInfo} />;
      break;
    case "inventario":
      view = <InventorySection key={unit} homeHref={homeHref} inventory={inventory} />;
      break;
    case "reglamento":
      view = <RulesSection homeHref={homeHref} rules={rules} />;
      break;
    case "ubicacion":
      view = <LocationSection homeHref={homeHref} location={template.location} />;
      break;
    default:
      view = <GuideHome unit={unit} homeHref={homeHref} />;
  }
  return <div className="page-enter" key={typeof section === "string" ? section : "inicio"}>{view}</div>;
}

function contactActions(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return [];
  return [
    { kind: "whatsapp", label: "WhatsApp", href: `https://wa.me/${digits}` },
    { kind: "phone", label: "Llamar", href: `tel:+${digits}` }
  ];
}
