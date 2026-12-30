"use client";

import { useActionState, useState } from "react";
import { homeCards, type GuideSection, type SharedSection } from "@/data/home";
import type { SharedGuide } from "@/lib/shared-guide";
import type { FormResult } from "@/lib/actions";
import { guideFields, scheduleFields, timePattern, type GuideContent, type GuideRule, type InventoryGroup } from "@/lib/guide-model";
import { FormFeedback, Submit } from "./Forms";
import { SharedFields } from "./SharedFields";

type TextField = keyof typeof guideFields;
type Item = { name: string; quantity: string };
type EditableGroup = Omit<InventoryGroup, "items"> & { items: Item[] };

export function GuideEditor({ content, template, initialSection, revision, action }: {
  content: GuideContent;
  template: SharedGuide;
  initialSection: GuideSection;
  revision: number;
  action: (state: FormResult, data: FormData) => Promise<FormResult>;
}) {
  const [section, setSection] = useState(initialSection);
  const [fields, setFields] = useState(content);
  const [rules, setRules] = useState(content.rules);
  const [inventory, setInventory] = useState<EditableGroup[]>(() => content.inventory.map((group) => ({
    ...group,
    items: group.items.map((item) => ({ ...item, quantity: String(item.quantity) }))
  })));
  const [openGroup, setOpenGroup] = useState("");
  const [result, submit] = useActionState(action, {});

  function field(key: TextField, { multiline = false, heading = false } = {}) {
    const { label, max } = guideFields[key];
    const attributes = {
      name: key,
      value: fields[key],
      maxLength: max,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setFields({ ...fields, [key]: event.target.value })
    };
    return (
      <label>
        {heading ? <span className="field-heading">{label}</span> : label}
        {multiline ? <textarea {...attributes} rows={3} /> : <input {...attributes} type={key === "ownerPhone" ? "tel" : "text"} autoComplete="off" />}
      </label>
    );
  }

  function scheduleField(key: typeof scheduleFields[number]) {
    const value = fields[key];
    const previousText = value && !timePattern.test(value) ? value : "";
    return (
      <div className="panel-form" key={key}>
        <label>{guideFields[key].label}
          <input type="time" name={previousText ? undefined : key} step={60} value={previousText ? "" : value}
            onChange={(event) => setFields({ ...fields, [key]: event.target.value })} />
        </label>
        {previousText && (
          <div>
            <input type="hidden" name={key} value={previousText} />
            <small>Horario guardado anteriormente: {previousText}</small>
            <button className="text-button" type="button" onClick={() => setFields({ ...fields, [key]: "" })}>
              Quitar horario anterior
            </button>
          </div>
        )}
      </div>
    );
  }

  function updateRule(index: number, changes: Partial<GuideRule>) {
    setRules((previous) => previous.map((rule, position) => position === index ? { ...rule, ...changes } : rule));
  }

  function updateGroup(id: string, changes: Partial<EditableGroup>) {
    setInventory((previous) => previous.map((group) => group.id === id ? { ...group, ...changes } : group));
  }

  function addGroup() {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    const id = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    setInventory([...inventory, { id, category: "", items: [] }]);
    setOpenGroup(id);
  }

  function updateItem(group: EditableGroup, index: number, changes: Partial<Item>) {
    updateGroup(group.id, { items: group.items.map((item, position) => position === index ? { ...item, ...changes } : item) });
  }

  function shared(section: SharedSection, heading: string) {
    return (
      <section className="panel-form shared-content">
        <div>
          <div className="card-heading shared-content-heading">
            <h2>{heading}</h2>
            <span className="read-only-tag">Solo lectura</span>
          </div>
          <p className="panel-muted">Contenido compartido que se modifica en la plantilla.</p>
        </div>
        <SharedFields template={template} section={section} readOnly />
      </section>
    );
  }

  return (
    <form action={submit} className="panel-form guide-editor">
      <input type="hidden" name="revision" value={result.revision ?? revision} />
      <input type="hidden" name="rules" value={JSON.stringify(rules)} />
      <input type="hidden" name="inventory" value={JSON.stringify(inventory)} />
      <nav className="editor-sections" aria-label="Secciones del editor">
        {homeCards.map(({ section: key, title }) => (
          <button type="button" key={key} aria-pressed={section === key} onClick={() => setSection(key)}>{title}</button>
        ))}
      </nav>

      <div hidden={section !== "informacion-util"}>
        <section className="panel-form page-enter">
          <h2 className="guide-editor-heading">Uso del departamento</h2>
          <div className="editor-card-grid">
            <section className="panel-card panel-form">
              <h3>Wi-Fi</h3>
              <div className="field-grid">{field("wifiName")}{field("wifiPassword")}</div>
            </section>
            <section className="panel-card panel-form">
              {field("television", { multiline: true, heading: true })}
            </section>
            <section className="panel-card panel-form">
              {field("appliances", { multiline: true, heading: true })}
            </section>
            <section className="panel-card panel-form">
              {field("parking", { multiline: true, heading: true })}
            </section>
            <section className="panel-card panel-form editor-full-width">
              <h3>Check-in / check-out</h3>
              <div className="field-grid">{scheduleFields.map(scheduleField)}</div>
            </section>
          </div>
        </section>
      </div>

      <div hidden={section !== "contactos"}>
        <section className="panel-form page-enter">
          <h2 className="guide-editor-heading">Contactos</h2>
          <section className="panel-card panel-form">
            <h3>Contacto del departamento</h3>
            <div className="field-grid">{field("ownerName")}{field("ownerPhone")}</div>
            {field("ownerNote", { multiline: true })}
          </section>
          {section === "contactos" && shared("contactos", "Contactos del edificio y emergencias")}
        </section>
      </div>

      {section === "edificio" && shared("edificio", "Edificio y amenities")}
      {section === "ubicacion" && shared("ubicacion", "Ubicación")}

      {section === "reglamento" && (
        <section className="panel-form page-enter">
          <h2 className="guide-editor-heading">Reglamento</h2>
          {shared("reglamento", "Reglas del edificio")}
          <section className="panel-card panel-form">
            <div className="card-heading">
              <h2>Reglas particulares</h2>
              <button className="panel-button secondary" type="button" disabled={rules.length >= 40}
                onClick={() => setRules([...rules, { title: "", description: "" }])}>Agregar regla</button>
            </div>
            <p>Estas reglas se muestran junto a las normas comunes del edificio.</p>
            {rules.map((rule, index) => (
              <div className="editor-entry panel-form" key={index}>
                <label>Regla {template.rules.length + index + 1} · Título<input value={rule.title} maxLength={120} onChange={(event) => updateRule(index, { title: event.target.value })} /></label>
                <label>Descripción<textarea value={rule.description} maxLength={1500} rows={3} onChange={(event) => updateRule(index, { description: event.target.value })} /></label>
                <button className="text-button" type="button" onClick={() => setRules(rules.filter((_, position) => index !== position))}>Quitar regla</button>
              </div>
            ))}
          </section>
        </section>
      )}

      {section === "inventario" && (
        <section className="panel-card panel-form page-enter">
          <div className="card-heading">
            <h2>Inventario</h2>
            <button className="panel-button secondary" type="button" disabled={inventory.length >= 40} onClick={addGroup}>Agregar categoría</button>
          </div>
          <p>Las categorías con artículos aparecen en el desplegable de la guía.</p>
          <div className="inventory-edit">
            {inventory.map((group) => (
              <section className="inventory-group" key={group.id}>
                <button className="inventory-toggle" type="button" aria-expanded={openGroup === group.id}
                  onClick={() => setOpenGroup(openGroup === group.id ? "" : group.id)}>
                  <strong>{group.category || "Nueva categoría"}</strong>
                  <span>{group.items.length} {group.items.length === 1 ? "artículo" : "artículos"} {openGroup === group.id ? "⌃" : "⌄"}</span>
                </button>
                {openGroup === group.id && (
                  <div className="inventory-body panel-form page-enter">
                    <label>Nombre de la categoría<input value={group.category} maxLength={120}
                      onChange={(event) => updateGroup(group.id, { category: event.target.value })} /></label>
                    {group.items.map((item, index) => (
                      <div className="inventory-item" key={index}>
                        <label>Artículo<input value={item.name} maxLength={160}
                          onChange={(event) => updateItem(group, index, { name: event.target.value })} /></label>
                        <label>Cantidad<input value={item.quantity} type="number" inputMode="numeric"
                          onChange={(event) => updateItem(group, index, { quantity: event.target.value })} /></label>
                        <button className="text-button" type="button" aria-label={`Quitar artículo ${index + 1}`}
                          onClick={() => updateGroup(group.id, { items: group.items.filter((_, position) => index !== position) })}>Quitar</button>
                      </div>
                    ))}
                    <div className="inventory-actions">
                      <button className="panel-button secondary" type="button" disabled={group.items.length >= 100}
                        onClick={() => updateGroup(group.id, { items: [...group.items, { name: "", quantity: "1" }] })}>Agregar artículo</button>
                      <button className="text-button" type="button"
                        onClick={() => setInventory(inventory.filter(({ id }) => id !== group.id))}>Quitar categoría</button>
                    </div>
                  </div>
                )}
              </section>
            ))}
          </div>
        </section>
      )}

      <div className="save-bar">
        <FormFeedback result={result} />
        {section !== "edificio" && section !== "ubicacion" && <Submit>Guardar cambios</Submit>}
      </div>
    </form>
  );
}
