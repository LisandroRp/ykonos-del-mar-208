import { redirect } from "next/navigation";
import { Guide } from "@/components/guide/Guide";
import { guestUnit } from "@/lib/guest";

export default async function GuestGuide({ params, searchParams }: {
  params: Promise<{ unit: string }>;
  searchParams: Promise<{ seccion?: string | string[] }>;
}) {
  const [{ unit }, { seccion }] = await Promise.all([params, searchParams]);
  const apartment = await guestUnit(unit);
  if (!apartment) redirect("/sin-acceso");

  return <Guide unit={unit} content={apartment.content} homeHref={`/${unit}/guia`} section={seccion} />;
}
