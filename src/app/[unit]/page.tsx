import Link from "next/link";
import { notFound } from "next/navigation";
import { GuideEditor } from "@/components/admin/GuideEditor";
import { GuestLink, Submit } from "@/components/admin/Forms";
import { Panel, UnitNavigation } from "@/components/admin/Panel";
import { rotateGuestLink, updateGuide } from "@/lib/actions";
import { homeCards, isGuideSection } from "@/data/home";
import { requireUnitUser } from "@/lib/auth";
import { unitPattern } from "@/lib/guide-model";
import { getGuideTemplate, getUnit } from "@/lib/store";

export const metadata = { title: "Editor de departamento" };

const linkDate = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Argentina/Buenos_Aires"
});

export default async function UnitEditor({ params, searchParams }: {
  params: Promise<{ unit: string }>;
  searchParams: Promise<{ tab?: string; renovado?: string; seccion?: string }>;
}) {
  const [{ unit }, query] = await Promise.all([params, searchParams]);
  if (!unitPattern.test(unit)) notFound();
  const user = await requireUnitUser(unit);
  const apartment = await getUnit(unit);
  if (!apartment) notFound();
  const tab = query.tab === "enlaces" ? "enlaces" : "contenido";
  const initialSection = isGuideSection(query.seccion) ? query.seccion : homeCards[0].section;

  return (
    <Panel user={user}>
      {user.role === "superadmin" && <Link className="panel-back" href="/admin">← Departamentos</Link>}
      <div className="panel-title editor-title">
        <div>
          <p className="brand-label">Guía de estadía</p>
          <h1>Departamento {unit}</h1>
        </div>
        <Link className="panel-button secondary" href={`/${unit}/vista`} prefetch={false}>Vista previa</Link>
      </div>
      <UnitNavigation unit={unit} tab={tab} />
      {tab === "enlaces" ? (
        <div className="link-panel">
          {query.renovado === "1" && <p className="form-feedback" role="status">Enlace renovado. El anterior ya no da acceso.</p>}
          <section className="panel-card">
            <h2>Enlace permanente</h2>
            <p>Podés compartir el mismo enlace siempre.</p>
            <GuestLink path={`/${unit}/${apartment.permanent}`} id="permanent-link" />
          </section>
          <section className="panel-card">
            <h2>Enlace renovable</h2>
            <p>Renovalo antes de compartir uno nuevo. Quienes tengan el enlace anterior perderán el acceso.</p>
            <GuestLink path={`/${unit}/${apartment.rotating}`} id="rotating-link" />
            <p className="link-date">Última actualización: <time dateTime={new Date(apartment.renewedAt).toISOString()}>{linkDate.format(apartment.renewedAt)}</time></p>
            <form action={rotateGuestLink.bind(null, unit)}>
              <Submit>Renovar enlace</Submit>
            </form>
          </section>
        </div>
      ) : (
        <GuideEditor key={`${unit}-${initialSection}`} content={apartment.content} template={(await getGuideTemplate()).content}
          initialSection={initialSection} revision={apartment.revision} action={updateGuide.bind(null, unit)} />
      )}
    </Panel>
  );
}
