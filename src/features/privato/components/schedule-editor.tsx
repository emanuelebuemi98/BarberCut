"use client";

import { startTransition, useActionState, useRef, useState, type FormEvent } from "react";
import { closingSlotsMissing, compileWeek, inferWeek, type WeekTemplate } from "@/lib/working-week";
import type { Absence, Schedule } from "@/server/rules";
import type { SavedSchedule, ScheduleDraft } from "@/server/schedule";
import type { FormState, StaffAction } from "../lib/forms";
import { VacationCalendar } from "./vacation-calendar";
import styles from "./schedule-editor.module.css";

type WeekFields = { days: number[]; open: string; close: string; duration: string; lunch: boolean; lunchStart: string; lunchEnd: string };
type Draft = { week: WeekFields | null; absences: Absence[]; version: number };
type Submission = { id: number; version: number; json: string; week: WeekTemplate | null };
type WeekPreview = { schedule: Pick<Schedule, "slots" | "pauses" | "dayOff">; template?: WeekTemplate; invalid?: boolean };
type SaveResult = { submission?: Submission; outcome: FormState; revision: string; savedWeek: WeekPreview };

const durations = [30, 45, 60, 90];
const defaults = (days: number[] = []): WeekFields => ({ days, open: "08:00", close: "19:00", duration: "45", lunch: false, lunchStart: "13:15", lunchEnd: "14:45" });
const clock = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
const interval = (start: number, end: number) => `${clock(start)}–${clock(end)}`;

function minute(value: string) {
  if (value === "24:00") return 1440;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return NaN;
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

function toTemplate(fields: WeekFields): WeekTemplate {
  return { days: fields.days, startMinute: minute(fields.open), endMinute: minute(fields.close), duration: Number(fields.duration),
    lunch: fields.lunch ? { startMinute: minute(fields.lunchStart), endMinute: minute(fields.lunchEnd) } : null };
}

function weekKey(template?: WeekTemplate) {
  if (!template) return "";
  const { days, startMinute, endMinute, duration, lunch } = template;
  // NaN (campo incompleto) resta distinto da un valore valido o da una pausa assente.
  return [[...days].sort((a, b) => a - b).join(","), startMinute, endMinute, duration, lunch?.startMinute, lunch?.endMinute].join("|");
}

function compiledPreview(template: WeekTemplate): WeekPreview {
  const result = compileWeek(template);
  if ("error" in result) return { schedule: { slots: [], pauses: [], dayOff: null }, invalid: true };
  return { schedule: { slots: result.slots, pauses: result.pauses, dayOff: null }, template };
}

function toFields(template: WeekTemplate): WeekFields {
  return { ...defaults(template.days), open: clock(template.startMinute), close: clock(template.endMinute), duration: String(template.duration),
    ...(template.lunch ? { lunch: true, lunchStart: clock(template.lunch.startMinute), lunchEnd: clock(template.lunch.endMinute) } : {}) };
}

function slotsFor(schedule: WeekPreview["schedule"], day: number) {
  if (day === schedule.dayOff) return [];
  return schedule.slots.filter(slot => slot.weekday === day && !schedule.pauses.some(pause =>
    pause.weekday === day && pause.startMinute < slot.endMinute && pause.endMinute > slot.startMinute
  )).sort((a, b) => a.startMinute - b.startMinute);
}

function WeekOverview({ preview, weekdays, fields, onDaysChange }: {
  preview: WeekPreview;
  weekdays: readonly string[];
  fields: WeekFields | null;
  onDaysChange: (days: number[]) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const days = weekdays.map((name, index) => {
    const day = index + 1;
    return { name, day, slots: slotsFor(preview.schedule, day), pauses: preview.schedule.pauses.filter(pause => pause.weekday === day) };
  });
  const active = days.find(day => day.day === selected) ?? days.find(day => day.slots.length) ?? days[0];
  const { template } = preview;
  const beforeLunch = template?.lunch && template.days.includes(active?.day)
    ? (template.lunch.startMinute - template.startMinute) % template.duration
    : 0;

  return (
    <div className={styles.weekOverview}>
      <div className={styles.weekGrid} role="group" aria-label={fields ? "Giorni lavorativi" : "Settimana salvata"}>
        {days.map(({ name, day, slots, pauses }) => {
          const checked = fields?.days.includes(day) ?? (slots.length > 0);
          const bounds = preview.template && checked ? interval(preview.template.startMinute, preview.template.endMinute)
            : slots.length ? interval(slots[0].startMinute, slots[slots.length - 1].endMinute) : null;
          const detail = <><strong>{name.slice(0, 3)}<span className="sr-only">{name.slice(3)}</span></strong>
            <span>{checked ? bounds ?? "Da impostare" : "Chiuso"}</span>
            {checked && <small>{slots.length} slot{pauses.length ? " · pausa" : ""}</small>}</>;
          if (!fields) return <div key={day} className={styles.weekDay} data-open={checked}>{detail}</div>;
          return <label key={day} className={styles.weekDay} data-open={checked}>
            <input type="checkbox" checked={checked} aria-label={name} onChange={event => onDaysChange(event.target.checked ? [...fields.days, day] : fields.days.filter(value => value !== day))} />
            {detail}
          </label>;
        })}
      </div>
      <section className={styles.preview} aria-labelledby="week-slots-title">
        <h3 id="week-slots-title">Slot della settimana tipo</h3>
        <label>Giorno da vedere
          <select value={active?.day} onChange={event => setSelected(Number(event.target.value))}>
            {days.map(({ day, name }) => <option key={day} value={day}>{name}</option>)}
          </select>
        </label>
        {active?.slots.length ? <>
          {active.pauses.length > 0 && <p className="muted">Pausa: {active.pauses.map(p => interval(p.startMinute, p.endMinute)).join(", ")}</p>}
          <ul className={styles.slots} role="list">{active.slots.map(s => {
            const length = s.endMinute - s.startMinute;
            const short = preview.template && s.endMinute === preview.template.endMinute && length < preview.template.duration;
            return <li key={s.startMinute}>{interval(s.startMinute, s.endMinute)}{short && <small>{length} min</small>}</li>;
          })}</ul>
        </> : <p>{preview.invalid ? "Correggi gli orari per vedere l’anteprima." : "Nessuno slot per questo giorno."}</p>}
        {beforeLunch > 0 && <p className="muted">{beforeLunch} min prima della pausa non prenotabili.</p>}
        <p className="muted">Anteprima prima di ferie e prenotazioni.</p>
      </section>
    </div>
  );
}

function WeekTimes({ fields, onChange }: { fields: WeekFields; onChange: (update: Partial<WeekFields>) => void }) {
  const [custom, setCustom] = useState(() => !durations.includes(Number(fields.duration)));
  return (
    <div className={styles.times}>
      <div className={styles.fields}>
        <label>Apertura<input type="time" value={fields.open} onChange={event => onChange({ open: event.target.value })} /></label>
        <label>Chiusura
          <input type="time" value={fields.close === "24:00" ? "00:00" : fields.close} onChange={event => {
            const close = event.target.value;
            onChange({ close: close === "00:00" ? "24:00" : close });
          }} />
        </label>
        <label>Durata appuntamento
          <select value={custom ? "custom" : fields.duration} onChange={event => {
            const next = event.target.value;
            setCustom(next === "custom");
            if (next !== "custom") onChange({ duration: next });
          }}>
            {durations.map(duration => <option key={duration} value={duration}>{duration} min</option>)}
            <option value="custom">Personalizzata</option>
          </select>
        </label>
        {custom && <label>Durata in minuti<input type="number" inputMode="numeric" min={1} max={1440} step={1} value={fields.duration} onChange={event => onChange({ duration: event.target.value })} /></label>}
      </div>
      <label className={styles.checkbox}><input type="checkbox" checked={fields.lunch} onChange={event => onChange({ lunch: event.target.checked })} /> Pausa pranzo</label>
      {fields.lunch && <>
        <div className={styles.fields}>
          <label>Pausa dalle<input type="time" value={fields.lunchStart} onChange={event => onChange({ lunchStart: event.target.value })} /></label>
          <label>Pausa alle<input type="time" value={fields.lunchEnd} onChange={event => onChange({ lunchEnd: event.target.value })} /></label>
        </div>
        <p className="muted">Gli appuntamenti ripartono dalla fine della pausa.</p>
      </>}
    </div>
  );
}

export function ScheduleEditor({ saveAction, weekdays, today, schedule, initialRevision }: {
  saveAction: StaffAction;
  weekdays: readonly string[];
  today: string;
  schedule: SavedSchedule;
  initialRevision: string;
}) {
  const [initialWeek] = useState(() => {
    const template = schedule.week ?? inferWeek(schedule);
    return template ? toFields(template) : schedule.slots.length === 0 && schedule.pauses.length === 0 && schedule.dayOff === null ? defaults() : null;
  });
  const [draft, setDraft] = useState<Draft>(() => ({ week: initialWeek, absences: schedule.absences, version: 0 }));
  const [closingSlotRequested, setClosingSlotRequested] = useState(false);
  const [error, setError] = useState<string>();
  const version = useRef(0);
  const lastId = useRef(0);
  const [result, dispatch, pending] = useActionState(async (
    previous: SaveResult, { submission, token }: { submission: Submission; token?: string },
  ): Promise<SaveResult> => {
    const data = new FormData();
    data.set("draft", submission.json);
    if (token) data.set("confirmation", token);
    const outcome = await saveAction(previous.outcome, data);
    return { submission, outcome, revision: outcome.revision ?? previous.revision,
      savedWeek: outcome.revision && submission.week ? compiledPreview(submission.week) : previous.savedWeek };
  }, { outcome: {}, revision: initialRevision, savedWeek: { schedule, template: initialWeek ? toTemplate(initialWeek) : undefined } });

  const { submission, outcome, revision, savedWeek } = result;
  const sameDraft = submission?.version === draft.version;
  const confirmation = sameDraft ? outcome.confirmation : undefined;
  const template = draft.week ? toTemplate(draft.week) : undefined;
  const sameWeek = weekKey(template) === weekKey(savedWeek.template);
  const canIncludeClosing = Boolean(sameWeek && template && closingSlotsMissing(template, savedWeek.schedule));
  const week = template && (!sameWeek || (closingSlotRequested && canIncludeClosing)) ? template : null;
  const compiled = week ? compileWeek(week) : undefined;
  const preview: WeekPreview = week ? compiledPreview(week) : savedWeek;

  function patch(update: (current: Draft) => Partial<Draft>) {
    const next = ++version.current;
    setError(undefined);
    setDraft(current => ({ ...current, ...update(current), version: next }));
  }

  function changeWeek(update: Partial<WeekFields>) {
    setClosingSlotRequested(false);
    patch(current => ({ week: { ...(current.week ?? defaults()), ...update } }));
  }

  function ready() {
    return !pending && lastId.current === (submission?.id ?? 0) && version.current === draft.version;
  }

  function send(payload: Pick<Submission, "json" | "week">, token?: string) {
    setError(undefined);
    const next = { id: ++lastId.current, version: draft.version, ...payload };
    startTransition(() => dispatch({ submission: next, token }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready() || confirmation) return;
    if (compiled && "error" in compiled) { setError(compiled.error); return; }
    const payload: ScheduleDraft = { revision, week, absences: draft.absences };
    send({ json: JSON.stringify(payload), week });
  }

  return (
    <form className={styles.editor} onSubmit={submit} noValidate aria-busy={pending}>
      <fieldset className={styles.editorFields} disabled={pending}>
        <legend className="sr-only">Calendario della disponibilità</legend>
        <h2>Settimana di lavoro</h2>
        {draft.week && <WeekTimes fields={draft.week} onChange={changeWeek} />}
        {draft.week && compiled && "error" in compiled && <p className="muted">{compiled.error}</p>}
        {draft.week && <p className="muted">Seleziona i giorni in cui lavori. Gli orari, la durata e la pausa valgono per tutti i giorni selezionati.</p>}
        {!draft.week && <div className={styles.existing}>
          <p>Gli orari salvati restano come sono. Puoi modificare solo le ferie oppure sostituire la settimana con orari uguali.</p>
          <button className="button secondary" type="button" onClick={() => changeWeek(defaults([...new Set(schedule.slots.map(s => s.weekday))].filter(day => day !== schedule.dayOff).sort()))}>Imposta settimana tipo</button>
        </div>}
        <WeekOverview preview={preview} weekdays={weekdays} fields={draft.week} onDaysChange={days => changeWeek({ days })} />
        {canIncludeClosing && <button className="button secondary" type="button" onClick={() => {
          setClosingSlotRequested(value => !value);
          patch(() => ({}));
        }}>{closingSlotRequested ? "Non includere lo slot breve" : "Includi ultimo slot breve"}</button>}
        {draft.week && <>
          {!draft.week.days.length && <p className="notice">Nessun giorno selezionato: non ci saranno orari prenotabili.</p>}
          {!savedWeek.template && <button className="button quiet" type="button" onClick={() => patch(() => ({ week: null }))}>Mantieni gli orari già salvati</button>}
        </>}
        <section className={styles.vacationSection} aria-labelledby="schedule-vacation-title">
          <h2 id="schedule-vacation-title">Ferie facoltative</h2>
          <VacationCalendar today={today} weekdays={weekdays} absences={draft.absences} onChange={absences => patch(() => ({ absences }))} />
        </section>
      </fieldset>
      <div className={styles.actions}>
        <button type="submit" className="button" disabled={pending || !!confirmation}>{pending ? "Salvataggio…" : "Salva disponibilità"}</button>
        {error && <p className="error" role="alert">{error}</p>}
        {sameDraft && outcome.error && <p className="error" role="alert">{outcome.error}</p>}
        {outcome.success && <p className="notice" role="status">{outcome.success}{!sameDraft && " Le modifiche successive non sono ancora state salvate."}</p>}
        {confirmation && !pending && <div className="notice stack">
          <div role="alert">
            <strong>{confirmation.count === 1 ? "Verrà eliminato definitivamente 1 appuntamento confermato." : `Verranno eliminati definitivamente ${confirmation.count} appuntamenti confermati.`}</strong>
            <p>I clienti non riceveranno un messaggio. Nessuna modifica verrà salvata finché non confermi.</p>
          </div>
          <div className="row">
            <button type="button" className="button destructive" onClick={() => { if (ready() && submission) send({ json: submission.json, week: submission.week }, confirmation.token); }}>Conferma ferie ed eliminazione</button>
            <button type="button" className="button secondary" onClick={() => patch(() => ({}))}>Non confermare</button>
          </div>
        </div>}
      </div>
    </form>
  );
}
