import Link from "next/link";
import { notFound } from "next/navigation";
import { Guide } from "@/components/guide/Guide";
import { isGuideSection } from "@/data/home";
import { requireUnitUser } from "@/lib/auth";
import { unitPattern } from "@/lib/guide-model";
import { getUnit } from "@/lib/store";

export default async function Preview({ params, searchParams }: {
  params: Promise<{ unit: string }>;
  searchParams: Promise<{ seccion?: string | string[] }>;
}) {
  const [{ unit }, { seccion }] = await Promise.all([params, searchParams]);
  if (!unitPattern.test(unit)) notFound();
  await requireUnitUser(unit);
  const apartment = await getUnit(unit);
  if (!apartment) notFound();

  return (
    <>
      <aside className="preview-banner">
        <span>Vista previa · Departamento {unit}</span>
        <Link href={isGuideSection(seccion) ? `/${unit}?seccion=${seccion}` : `/${unit}`}>Volver al editor</Link>
      </aside>
      <Guide unit={unit} content={apartment.content} homeHref={`/${unit}/vista`} section={seccion} />
    </>
  );
}
