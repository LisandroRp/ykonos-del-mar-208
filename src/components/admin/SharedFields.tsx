import type { SharedSection } from "@/data/home";
import { sharedGuideGroups, type SharedGuide } from "@/lib/shared-guide";

export function SharedFields({ template, section, readOnly = false }: {
  template: SharedGuide;
  section: SharedSection;
  readOnly?: boolean;
}) {
  const groups = sharedGuideGroups(template, section);

  return (
    <div className="shared-field-groups" data-section={section}>
      {groups.map(({ title, fields }) => (
        <section className="panel-card panel-form" key={fields[0].name}>
          <h3>{title}</h3>
          {fields.map(({ name, label, value, max, multiline, optional, phone }) => {
            if (readOnly) {
              return (
                <dl className="shared-field-value" key={name}>
                  <dt>{label}</dt>
                  <dd>{value || "Sin dato"}</dd>
                </dl>
              );
            }
            const attributes = { name, defaultValue: value, maxLength: max, required: !optional };
            return (
              <label key={name}>{label}
                {multiline ? <textarea {...attributes} rows={3} /> : <input {...attributes} type={phone ? "tel" : "text"} />}
              </label>
            );
          })}
        </section>
      ))}
    </div>
  );
}
