import Link from "next/link";
import { ActionForm, Submit } from "@/components/admin/Forms";
import { Panel } from "@/components/admin/Panel";
import { SharedFields } from "@/components/admin/SharedFields";
import { homeCards, isSharedSection } from "@/data/home";
import { requireSuperadmin } from "@/lib/auth";
import { getGuideTemplate } from "@/lib/store";
import { updateTemplate } from "@/lib/template-actions";

export const metadata = { title: "Plantilla de la guía" };

export default async function TemplatePage({ searchParams }: {
  searchParams: Promise<{ seccion?: string; guardado?: string }>;
}) {
  const [user, query] = await Promise.all([requireSuperadmin(), searchParams]);
  const section = isSharedSection(query.seccion) ? query.seccion : "reglamento";
  const template = await getGuideTemplate();

  return (
    <Panel user={user}>
      <Link className="panel-back" href="/admin">← Departamentos</Link>
      <div className="panel-title">
        <h1>Plantilla de la guía</h1>
        <p>Los cambios en estas secciones se aplican a todas las guías.</p>
      </div>
      <nav className="editor-sections" aria-label="Secciones de la plantilla">
        {homeCards.filter(({ section }) => isSharedSection(section)).map((card) => (
          <Link key={card.section} href={`/admin/plantilla?seccion=${card.section}`}
            aria-current={section === card.section ? "page" : undefined}>{card.title}</Link>
        ))}
      </nav>
      {query.guardado === "1" && <p className="form-feedback template-feedback" role="status">Plantilla guardada.</p>}
      <ActionForm key={`${section}-${template.revision}`} action={updateTemplate.bind(null, section)} className="panel-form template-form">
        <input type="hidden" name="revision" value={template.revision} />
        <SharedFields template={template.content} section={section} />
        <div className="save-bar"><Submit>Guardar plantilla</Submit></div>
      </ActionForm>
    </Panel>
  );
}
