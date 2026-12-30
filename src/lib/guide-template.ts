import { amenities, services } from "@/data/building";
import { contacts, emergencies, ownerPhone } from "@/data/contacts";
import { inventory } from "@/data/inventory";
import { rules } from "@/data/rules";
import { usefulInfo } from "@/data/usefulInfo";
import type { GuideContent } from "./guide-model";
import type { SharedGuide } from "./shared-guide";

const commonContacts = contacts.slice(1);
const commonRuleTitles = new Set(["Ruidos", "Amenities"]);
const commonRules = rules.filter((rule) => commonRuleTitles.has(rule.title));

export function newGuide(): GuideContent {
  return {
    wifiName: "",
    wifiPassword: "",
    television: "",
    appliances: "",
    parking: "",
    checkIn: "",
    checkOut: "",
    ownerName: "",
    ownerPhone: "",
    ownerNote: "",
    rules: [],
    inventory: inventory.map(({ id, category }) => ({ id, category, items: [] }))
  };
}

export function original208(): GuideContent {
  const instructions = (title: string) =>
    usefulInfo.find((section) => section.title === title)?.items.join("\n") ?? "";

  return {
    ...newGuide(),
    television: instructions("TV"),
    appliances: instructions("Electrodomésticos"),
    parking: instructions("Estacionamiento"),
    ownerName: contacts[0].name,
    ownerPhone,
    ownerNote: contacts[0].description,
    rules: rules.filter((rule) => !commonRuleTitles.has(rule.title)),
    inventory
  };
}

export function defaultSharedGuide(): SharedGuide {
  return {
    rules: commonRules,
    building: {
      subtitle: "Espacios pensados para disfrutar Pinamar tanto dentro como fuera del departamento.",
      introLabel: "Living Hotel & SPA",
      introTitle: "Todo lo que necesitás, sin salir del edificio.",
      introDescription: "Ykonos del Mar combina espacios de descanso, entretenimiento y servicios para hacer más cómoda tu estadía.",
      poolLabel: "Relax",
      poolTitle: "Piscina exterior climatizada",
      amenitiesIntro: "Espacios disponibles dentro de Ykonos del Mar.",
      servicesLabel: "Experiencia Ykonos",
      servicesTitle: "La comodidad de un departamento, con servicios de hotel.",
      servicesDescription: "El edificio suma servicios pensados para simplificar la estadía y disfrutar Pinamar con mayor comodidad.",
      servicesIntro: "Servicios disponibles en el edificio.",
      note: "Los horarios, modalidades de uso y disponibilidad de algunos amenities o servicios pueden variar. Ante cualquier duda, consultá con conserjería.",
      amenities: amenities.map(({ name, ...amenity }) => ({ ...amenity, title: name })),
      services
    },
    contacts: commonContacts.map((contact) => ({
      icon: contact.icon,
      name: contact.name,
      description: contact.description,
      phone: contact.actions?.find(({ kind }) => kind === "phone")?.href.replace("tel:", "") ?? "",
      placeholder: contact.placeholder ?? ""
    })),
    emergencies,
    location: {
      name: "Ykonos del Mar",
      street: "Eneas y Jason",
      city: "Pinamar, Buenos Aires",
      area: "Centro de Pinamar",
      reference: "A 1 cuadra de Bunge"
    }
  };
}
