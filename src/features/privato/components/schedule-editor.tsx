"use client";

import { startTransition, useActionState, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { FormState, StaffAction } from "../lib/forms";
import styles from "./schedule-editor.module.css";

type Interval = { weekday: number; startMinute: number; endMinute: number };
type Band = Interval & { duration: number };
type Absence = { startDate: string; endDate: string; publicAsVacation?: boolean };
export type ScheduleDraft = { dayOff: number | null; bands: Band[]; pauses: Interval[]; absences: Absence[] };

type IntervalInput = { weekday: number; startTime: string; endTime: string; endAtMidnight: boolean };
type BandInput = IntervalInput & { durationChoice: string; customMinutes: string };
type Row<T> = { id: number; value: T };
type DraftInput = {
  revision: number;
  dayOff: number | null;
  bands: Row<BandInput>[];
  pauses: Row<IntervalInput>[];
  absences: Row<Absence>[];
};

type Submission = { id: number; revision: number; json: string };
type EditorResult = { submitted: Submission | null; outcome: FormState };

const durations = [30, 45, 60, 90];
const slotLimit = 336;
const periodLimit = 100;

function clockTime(minute: number) {
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

function timeMinute(time: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN;
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

function intervalInput({ weekday, startMinute, endMinute }: Interval): IntervalInput {
  return { weekday, startTime: clockTime(startMinute), endTime: endMinute === 1440 ? "" : clockTime(endMinute), endAtMidnight: endMinute === 1440 };
}

function readInterval({ weekday, startTime, endTime, endAtMidnight }: IntervalInput): Interval | null {
  const startMinute = timeMinute(startTime);
  const endMinute = endAtMidnight ? 1440 : timeMinute(endTime);
  return endMinute > startMinute ? { weekday, startMinute, endMinute } : null;
}

function bandDetails(input: BandInput) {
  const interval = readInterval(input);
  const duration = Number(input.durationChoice === "custom" ? input.customMinutes : input.durationChoice);
  if (!interval || !Number.isInteger(duration) || duration < 1 || duration > 1440) return null;
  const length = interval.endMinute - interval.startMinute;
  return { band: { ...interval, duration }, count: Math.floor(length / duration), remainder: length % duration };
}

function makeInitialInput(draft: ScheduleDraft): DraftInput {
  return {
    revision: 0,
    dayOff: draft.dayOff,
    bands: draft.bands.map((band, id) => ({ id, value: {
      ...intervalInput(band),
      durationChoice: durations.includes(band.duration) ? String(band.duration) : "custom",
      customMinutes: String(band.duration),
    } })),
    pauses: draft.pauses.map((pause, id) => ({ id, value: intervalInput(pause) })),
    absences: draft.absences.map((value, id) => ({ id, value })),
  };
}

function dateIsValid(value: string) {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validate(input: DraftInput): { draft: ScheduleDraft } | { error: string } {
  const draft: ScheduleDraft = { dayOff: input.dayOff, bands: [], pauses: [], absences: [] };
  let slotCount = 0;
  for (const [index, { value }] of input.bands.entries()) {
    const label = `Fascia ${index + 1}`;
    if (!readInterval(value)) return { error: `${label}: l’ora di fine deve essere dopo l’inizio.` };
    const details = bandDetails(value);
    if (!details) return { error: `${label}: la durata deve essere un numero intero tra 1 e 1440 minuti.` };
    if (!details.count) return { error: `${label}: la durata supera la lunghezza della fascia.` };
    draft.bands.push(details.band);
    slotCount += details.count;
  }
  const sorted = [...draft.bands].sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute);
  if (sorted.some((band, i) => i > 0 && sorted[i - 1].weekday === band.weekday && sorted[i - 1].endMinute > band.startMinute)) {
    return { error: "Le fasce dello stesso giorno non possono sovrapporsi." };
  }
  if (slotCount > slotLimit) return { error: `Puoi impostare al massimo ${slotLimit} slot settimanali prima delle pause.` };
  for (const [index, { value }] of input.pauses.entries()) {
    const interval = readInterval(value);
    if (!interval) return { error: `Pausa ${index + 1}: l’ora di fine deve essere dopo l’inizio.` };
    draft.pauses.push(interval);
  }
  for (const [index, { value }] of input.absences.entries()) {
    if (!dateIsValid(value.startDate) || !dateIsValid(value.endDate) || value.endDate < value.startDate) {
      return { error: `Periodo ${index + 1}: indica due date valide; la fine non può precedere l’inizio.` };
    }
    draft.absences.push(value);
  }
  return { draft };
}

function updateRow<T>(rows: Row<T>[], id: number, patch: Partial<T>) {
  return rows.map((row) => row.id === id ? { id, value: { ...row.value, ...patch } } : row);
}

function DayOptions({ weekdays }: { weekdays: readonly string[] }) {
  return weekdays.map((day, index) => <option key={day} value={index + 1}>{day}</option>);
}

function IntervalFields({ value, weekdays, onChange }: {
  value: IntervalInput;
  weekdays: readonly string[];
  onChange: (patch: Partial<IntervalInput>) => void;
}) {
  return (
    <div className={styles.intervalFields}>
      <label className={styles.weekday}>Giorno
        <select value={value.weekday} onChange={(event) => onChange({ weekday: Number(event.target.value) })}>
          <DayOptions weekdays={weekdays} />
        </select>
      </label>
      <label>Dalle
        <input type="time" required value={value.startTime} onChange={(event) => onChange({ startTime: event.target.value })} />
      </label>
      <div>
        {value.endAtMidnight ? <p className={styles.fixedTime}>Alle <strong>24:00</strong></p> : (
          <label>Alle
            <input type="time" required value={value.endTime} onChange={(event) => onChange({ endTime: event.target.value })} />
          </label>
        )}
        <label className={styles.checkbox}>
          <input type="checkbox" checked={value.endAtMidnight} onChange={(event) => onChange({ endAtMidnight: event.target.checked })} />
          Fine alle 24:00
        </label>
      </div>
    </div>
  );
}

function EditRow({ title, removeLabel, onRemove, children }: {
  title: string;
  removeLabel: string;
  onRemove: () => void;
  children: ReactNode;
}) {
  return (
    <fieldset className={styles.editRow}>
      <legend>{title}</legend>
      {children}
      <button type="button" className="button quiet" aria-label={removeLabel} onClick={onRemove}>Rimuovi</button>
    </fieldset>
  );
}

export function ScheduleEditor({ saveAction, weekdays, initialDraft }: {
  saveAction: StaffAction;
  weekdays: readonly string[];
  initialDraft: ScheduleDraft;
}) {
  const [input, setInput] = useState(() => makeInitialInput(initialDraft));
  const [localError, setLocalError] = useState<string>();
  const revision = useRef(0);
  const addedRows = useRef(0);
  const lastSubmissionId = useRef(0);
  const form = useRef<HTMLFormElement>(null);
  const [result, dispatch, pending] = useActionState(async (previous: EditorResult, request: { submitted: Submission; token?: string }): Promise<EditorResult> => {
    const { submitted, token } = request;
    const data = new FormData();
    data.set("draft", submitted.json);
    if (token !== undefined) data.set("confirmation", token);
    return { submitted, outcome: await saveAction(previous.outcome, data) };
  }, { submitted: null, outcome: {} });

  const { submitted, outcome } = result;
  const matchesDraft = submitted?.revision === input.revision;
  const confirmation = matchesDraft ? outcome.confirmation : undefined;

  function updateInput(change: (current: DraftInput) => Partial<DraftInput>) {
    const nextRevision = ++revision.current;
    setInput((current) => ({ ...current, ...change(current), revision: nextRevision }));
  }

  function canSend() {
    // Le ref bloccano anche eventi ravvicinati prima che React aggiorni il DOM.
    return !pending && lastSubmissionId.current === (submitted?.id ?? 0) && revision.current === input.revision;
  }

  function send(json: string, token?: string) {
    const submitted = { id: ++lastSubmissionId.current, revision: input.revision, json };
    setLocalError(undefined);
    startTransition(() => dispatch({ submitted, token }));
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend() || confirmation) return;
    const validated = validate(input);
    if ("error" in validated) {
      setLocalError(validated.error);
      return;
    }
    send(JSON.stringify(validated.draft));
  }

  function confirm() {
    if (!canSend() || !confirmation || !submitted || !form.current?.reportValidity()) return;
    // Il token è valido per questa esatta bozza: non ricostruirla dagli input.
    send(submitted.json, confirmation.token);
  }

  function addBand() {
    const id = --addedRows.current;
    updateInput((current) => {
      if (current.bands.length >= slotLimit) return {};
      const weekdaysAvailable = weekdays.map((_, index) => index + 1).filter((day) => day !== current.dayOff);
      const weekday = weekdaysAvailable.find((day) => !current.bands.some(({ value }) => value.weekday === day)) ?? weekdaysAvailable[0];
      const value = { weekday, startTime: "09:00", endTime: "12:00", endAtMidnight: false, durationChoice: "60", customMinutes: "60" };
      return { bands: [...current.bands, { id, value }] };
    });
  }

  function addPause() {
    const id = --addedRows.current;
    updateInput((current) => {
      if (current.pauses.length >= periodLimit) return {};
      const weekday = current.bands[0]?.value.weekday ?? (current.dayOff === 1 ? 2 : 1);
      const value = { weekday, startTime: "13:00", endTime: "14:00", endAtMidnight: false };
      return { pauses: [...current.pauses, { id, value }] };
    });
  }

  function addAbsence() {
    const id = --addedRows.current;
    updateInput((current) => current.absences.length >= periodLimit ? {} : {
      absences: [...current.absences, { id, value: { startDate: "", endDate: "", publicAsVacation: true } }],
    });
  }

  return (
    <form ref={form} onSubmit={onSubmit} className={styles.editor} aria-busy={pending}>
      <label className={styles.dayOff}>Giorno libero settimanale
        <select value={input.dayOff ?? ""} onChange={(event) => {
          const dayOff = event.target.value === "" ? null : Number(event.target.value);
          updateInput(() => ({ dayOff }));
        }}>
          <option value="">Nessun giorno fisso</option>
          <DayOptions weekdays={weekdays} />
        </select>
      </label>

      <section className={styles.editorSection}>
        <div className="section-heading">
          <h2>Fasce di lavoro</h2>
          <p className="muted">Puoi impostare più fasce nello stesso giorno, purché non si sovrappongano. I minuti residui non sono prenotabili.</p>
        </div>
        {input.bands.length === 0 && <p>Nessuna fascia impostata.</p>}
        {input.bands.map(({ id, value }, index) => {
          const details = bandDetails(value);
          const patchBand = (patch: Partial<BandInput>) => updateInput((current) => ({ bands: updateRow(current.bands, id, patch) }));
          return (
            <EditRow key={id} title={`Fascia ${index + 1}`} removeLabel={`Rimuovi fascia ${index + 1}`}
              onRemove={() => updateInput((current) => ({ bands: current.bands.filter((row) => row.id !== id) }))}>
              <IntervalFields value={value} weekdays={weekdays} onChange={patchBand} />
              <div className={styles.pairFields}>
                <label>Durata appuntamento
                  <select value={value.durationChoice} onChange={(event) => patchBand({ durationChoice: event.target.value })}>
                    {durations.map((duration) => <option key={duration} value={duration}>{duration} min</option>)}
                    <option value="custom">Personalizzata</option>
                  </select>
                </label>
                {value.durationChoice === "custom" && (
                  <label>Durata in minuti
                    <input type="number" inputMode="numeric" min={1} max={1440} step={1} required value={value.customMinutes}
                      onChange={(event) => patchBand({ customMinutes: event.target.value })} />
                  </label>
                )}
              </div>
              <p className={styles.preview} aria-live="polite">
                {details ? <>
                  <strong>{details.count} {details.count === 1 ? "slot intero" : "slot interi"}</strong> · {details.remainder} min residui.
                  {value.weekday === input.dayOff ? " Non prenotabile nel giorno libero." : " Stima prima di pause e assenze."}
                </> : "Imposta orari e durata validi per vedere l’anteprima."}
              </p>
            </EditRow>
          );
        })}
        <button type="button" className="button secondary" disabled={input.bands.length >= slotLimit} onClick={addBand}>Aggiungi fascia</button>
      </section>

      <section className={styles.editorSection}>
        <div className="section-heading">
          <h2>Pause settimanali</h2>
          <p className="muted">Una pausa rende indisponibili gli slot che si sovrappongono, senza spostare gli altri. Per ripartire a un’ora precisa, aggiungi una seconda fascia.</p>
        </div>
        {input.pauses.length === 0 && <p>Nessuna pausa impostata.</p>}
        {input.pauses.map(({ id, value }, index) => (
          <EditRow key={id} title={`Pausa ${index + 1}`} removeLabel={`Rimuovi pausa ${index + 1}`}
            onRemove={() => updateInput((current) => ({ pauses: current.pauses.filter((row) => row.id !== id) }))}>
            <IntervalFields value={value} weekdays={weekdays}
              onChange={(patch) => updateInput((current) => ({ pauses: updateRow(current.pauses, id, patch) }))} />
          </EditRow>
        ))}
        <button type="button" className="button secondary" disabled={input.pauses.length >= periodLimit} onClick={addPause}>Aggiungi pausa</button>
      </section>

      <section className={styles.editorSection}>
        <div className="section-heading">
          <h2>Ferie e assenze (facoltative)</h2>
          <p className="muted">Le date «Dal» e «Al» sono incluse. Per un solo giorno, scegli la stessa data in entrambi i campi. Le assenze private bloccano le prenotazioni ma non appaiono come ferie ai clienti.</p>
        </div>
        {input.absences.length === 0 && <p>Nessun periodo impostato.</p>}
        {input.absences.map(({ id, value }, index) => {
          const patchAbsence = (patch: Partial<Absence>) => updateInput((current) => ({ absences: updateRow(current.absences, id, patch) }));
          return (
            <EditRow key={id} title={`Periodo ${index + 1}`} removeLabel={`Rimuovi periodo ${index + 1}`}
              onRemove={() => updateInput((current) => ({ absences: current.absences.filter((row) => row.id !== id) }))}>
              <div className={styles.pairFields}>
                <label>Dal
                  <input type="date" min="0001-01-01" max="9999-12-31" required value={value.startDate}
                    onChange={(event) => patchAbsence({ startDate: event.target.value })} />
                </label>
                <label>Al
                  <input type="date" min="0001-01-01" max="9999-12-31" required value={value.endDate}
                    onChange={(event) => patchAbsence({ endDate: event.target.value })} />
                </label>
              </div>
              <div>
                <label className={styles.checkbox}>
                  <input type="checkbox" checked={value.publicAsVacation === true}
                    onChange={(event) => patchAbsence({ publicAsVacation: event.target.checked })} />
                  Mostra ai clienti come ferie
                </label>
                <p className="muted">{value.publicAsVacation ? "Visibile ai clienti come «In ferie»." : "Assenza privata."}</p>
              </div>
            </EditRow>
          );
        })}
        <button type="button" className="button secondary" disabled={input.absences.length >= periodLimit} onClick={addAbsence}>Aggiungi ferie</button>
      </section>

      <div className={styles.editorSection}>
        <button type="submit" className="button" disabled={pending || Boolean(confirmation)}>
          {pending ? "Salvataggio…" : "Salva orari e assenze"}
        </button>
        {localError && <p className="error" role="alert">{localError}</p>}
        {outcome.error && <p className="error" role="alert">{outcome.error}</p>}
        {outcome.success && <p className="notice" role="status">
          {outcome.success}{!matchesDraft && " Le modifiche alla bozza non sono ancora state salvate."}
        </p>}
        {outcome.confirmation && !pending && (confirmation ? (
          <div className="notice stack">
            <div role="alert">
              <strong>{confirmation.count === 1 ? "Verrà annullato 1 appuntamento confermato." : `Verranno annullati ${confirmation.count} appuntamenti confermati.`}</strong>
              <p>I clienti non riceveranno un messaggio. Le modifiche non saranno salvate finché non confermi.</p>
            </div>
            <div className={styles.confirmActions}>
              <button type="button" className="button destructive" onClick={confirm}>Conferma ferie e annullamenti</button>
              <button type="button" className="button secondary" onClick={() => updateInput(() => ({}))}>Non confermare</button>
            </div>
          </div>
        ) : (
          <p className="notice" role="status">La conferma non è più valida. Salva di nuovo la bozza per verificare gli appuntamenti.</p>
        ))}
      </div>
    </form>
  );
}
