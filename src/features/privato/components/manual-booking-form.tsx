"use client";

import { useState, type ReactNode } from "react";
import type { StaffAction } from "../lib/forms";
import { ActionForm } from "./action-form";

export function ManualBookingForm({ action, slots, choices }: {
  action: StaffAction;
  slots: ReactNode;
  choices: { value: string; label: string }[];
}) {
  const [selected, setSelected] = useState(false);

  return (
    <ActionForm action={action} submit={selected ? "Conferma appuntamento" : undefined}>
      <fieldset onChange={event => {
        const input = event.target;
        if (input instanceof HTMLInputElement && input.name === "start" && input.checked) setSelected(true);
      }}>
        <legend>Scegli un orario libero</legend>
        {slots}
      </fieldset>
      {selected && <>
        <div className="grid">
          <label>Nome <input required name="firstName" autoComplete="off" maxLength={80} /></label>
          <label>Cognome <input required name="lastName" autoComplete="off" maxLength={80} /></label>
        </div>
        <label>Servizio
          <select name="choice" required defaultValue="">
            <option value="" disabled>Scegli un servizio</option>
            {choices.map(choice => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
          </select>
        </label>
      </>}
    </ActionForm>
  );
}
