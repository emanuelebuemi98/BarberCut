"use client";

import { startTransition, useActionState, useState, type FormEvent, type ReactNode } from "react";
import type { FormState, StaffAction } from "../lib/forms";

export function ActionForm({ action, children, submit, destructive = false }: {
  action: StaffAction;
  children?: ReactNode;
  submit?: string;
  destructive?: boolean;
}) {
  const [state, dispatch, pending] = useActionState(action, {} as FormState);
  const [hiddenCode, setHiddenCode] = useState<string>();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!submit || pending) return;
    // Conserva i campi quando il server rifiuta il salvataggio.
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }

  const code = !pending && state.code && state.code !== hiddenCode ? state.code : undefined;
  return (
    <form action={dispatch} onSubmit={onSubmit} className="stack" aria-busy={pending}>
      {children}
      {submit && <div className="row">
        <button type="submit" className={destructive ? "button destructive" : "button"} disabled={pending}>{pending ? "Attendi…" : submit}</button>
      </div>}
      {!pending && state.error && <p className="error" role="alert">{state.error}</p>}
      {!pending && state.success && <p className="notice" role="status">{state.success}</p>}
      {code && (
        <div className="notice stack" aria-live="polite">
          <strong>Nuovo codice personale: <code>{code}</code></strong>
          <p>Copialo ora e consegnalo al barbiere in privato. Il codice non sarà consultabile di nuovo.</p>
          <div className="row">
            <button className="button secondary" type="button" onClick={() => setHiddenCode(code)}>Nascondi codice</button>
          </div>
        </div>
      )}
    </form>
  );
}
