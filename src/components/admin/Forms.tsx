"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { FormResult } from "@/lib/actions";

export function Submit({ children, quiet = false }: { children: ReactNode; quiet?: boolean }) {
  const { pending } = useFormStatus();
  return <button className={quiet ? "panel-button secondary" : "panel-button"} disabled={pending}>{pending ? "Un momento…" : children}</button>;
}

export function FormFeedback({ result }: { result: FormResult }) {
  if (result.error) return <p className="form-feedback error" role="alert">{result.error}</p>;
  if (result.message) return <p className="form-feedback" role="status">{result.message}</p>;
  return null;
}

export function ActionForm({ action, children, className }: {
  action: (state: FormResult, data: FormData) => Promise<FormResult>;
  children: ReactNode;
  className?: string;
}) {
  const [result, submit] = useActionState(action, {});
  return (
    <form action={submit} className={className}>
      {children}
      <FormFeedback result={result} />
    </form>
  );
}

export function GuestLink({ path, id }: { path: string; id: string }) {
  const [feedback, setFeedback] = useState<{ path: string; error: boolean } | null>(null);
  const [origin, setOrigin] = useState("");
  const value = origin + path;
  const message = feedback?.path === path
    ? feedback.error ? "Seleccioná y copiá el enlace del campo." : "Enlace copiado."
    : "";

  useEffect(() => {
    if (!feedback || feedback.error) return;
    const timeout = window.setTimeout(() => setFeedback(null), 3000);
    return () => window.clearTimeout(timeout);
  }, [feedback]);

  async function copy() {
    const currentOrigin = window.location.origin;
    setOrigin(currentOrigin);
    try {
      await navigator.clipboard.writeText(currentOrigin + path);
      setFeedback({ path, error: false });
    } catch {
      const field = document.getElementById(id);
      if (field instanceof HTMLInputElement) {
        field.value = currentOrigin + path;
        field.focus();
        field.select();
      }
      setFeedback({ path, error: true });
    }
  }

  return (
    <>
      <div className="link-controls">
        <input id={id} aria-label="Enlace para huéspedes" value={value} readOnly spellCheck={false}
          onFocus={(event) => {
            const fullLink = window.location.origin + path;
            setOrigin(window.location.origin);
            event.currentTarget.value = fullLink;
            event.currentTarget.select();
          }} />
        <button className="panel-button secondary" type="button" onClick={copy}>Copiar enlace</button>
      </div>
      <p className="copy-feedback" role="status" aria-atomic="true">
        {message && <span className="copy-feedback-message page-enter" data-error={feedback?.error}>{message}</span>}
      </p>
    </>
  );
}
