"use client";

import { useId, useState, type ReactNode } from "react";

export function CreatePanel({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const contentId = useId();

  return (
    <section className="panel-card create-panel">
      <button className="create-panel-toggle" type="button" aria-expanded={open}
        aria-controls={contentId} onClick={() => setOpen((previous) => !previous)}>
        <span>{title}</span>
        <span className="create-chevron" aria-hidden="true" />
      </button>
      <div className="create-panel-body" id={contentId} inert={!open}>
        <div className="create-panel-clip">
          <div className="create-panel-fields">{children}</div>
        </div>
      </div>
    </section>
  );
}
