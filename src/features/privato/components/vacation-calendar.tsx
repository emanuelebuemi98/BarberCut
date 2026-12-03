"use client";

import { Temporal } from "@js-temporal/polyfill";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { Absence } from "@/server/rules";
import styles from "./vacation-calendar.module.css";

const emptySelection = { startDate: "", endDate: "" };
const periodLimit = 100; // Stesso limite della bozza orari: riguarda il numero di periodi, non la durata.

type Selection = typeof emptySelection;

function isCivilDate(value: string) {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  try {
    return Temporal.PlainDate.from(value).toString() === value;
  } catch {
    return false;
  }
}

function shortDate(value: string) {
  return value.split("-").reverse().join("/");
}

function periodKey({ startDate, endDate, publicAsVacation }: Absence) {
  return `${publicAsVacation === true ? "ferie" : "assenza"}:${startDate}:${endDate}`;
}

function nextKeyboardDay(day: Temporal.PlainDate, key: string) {
  switch (key) {
    case "ArrowLeft": return day.subtract({ days: 1 });
    case "ArrowRight": return day.add({ days: 1 });
    case "ArrowUp": return day.subtract({ days: 7 });
    case "ArrowDown": return day.add({ days: 7 });
    case "Home": return day.subtract({ days: day.dayOfWeek - 1 });
    case "End": return day.add({ days: 7 - day.dayOfWeek });
    case "PageUp": return day.subtract({ months: 1 });
    case "PageDown": return day.add({ months: 1 });
  }
}

export function VacationCalendar({ today, weekdays, absences, onChange }: {
  today: string;
  weekdays: readonly string[];
  absences: Absence[];
  onChange: (value: Absence[]) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(today);
  const [selection, setSelection] = useState(emptySelection);
  const [feedback, setFeedback] = useState("");
  const activeDay = useRef<HTMLButtonElement>(null);
  const focusDay = useRef(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const periodList = useRef<HTMLUListElement>(null);
  const removedIndex = useRef<number | null>(null);
  const periods = [...new Map(absences.map(period => [periodKey(period), period])).values()];
  const { startDate, endDate } = selection;
  const hasSelection = Boolean(startDate || endDate);
  const complete = isCivilDate(startDate) && isCivilDate(endDate);
  const ordered = complete && startDate <= endDate;
  const selectedVacation = ordered && absences.some(period => period.publicAsVacation === true && period.startDate === startDate && period.endDate === endDate);
  const atLimit = absences.length >= periodLimit;

  useEffect(() => {
    if (focusDay.current) {
      focusDay.current = false;
      activeDay.current?.focus();
    }
  }, [cursor]);

  useEffect(() => {
    if (removedIndex.current === null) return;
    const index = Math.min(removedIndex.current, periods.length - 1);
    removedIndex.current = null;
    const nextButton = periodList.current?.querySelectorAll("button")[index];
    (nextButton ?? toggle.current)?.focus();
  }, [absences, periods.length]);

  function updateSelection(next: Selection) {
    setSelection(next);
    setFeedback("");
  }

  function selectDay(date: string) {
    if (startDate && !endDate) {
      updateSelection(date < startDate ? { startDate: date, endDate: startDate } : { startDate, endDate: date });
    } else if (endDate && !startDate) {
      updateSelection(date > endDate ? { startDate: endDate, endDate: date } : { startDate: date, endDate });
    } else {
      updateSelection({ startDate: date, endDate: "" });
    }
    setCursor(date);
  }

  function editDate(field: keyof Selection, value: string) {
    updateSelection({ ...selection, [field]: value });
    if (isCivilDate(value)) setCursor(value);
  }

  function handleDayKey(event: KeyboardEvent<HTMLButtonElement>, day: Temporal.PlainDate) {
    const next = nextKeyboardDay(day, event.key);
    if (!next) return;
    event.preventDefault();
    const date = next.toString();
    if (!isCivilDate(date) || date === cursor) return;
    focusDay.current = true;
    setCursor(date);
  }

  function addVacation() {
    if (!ordered || atLimit || selectedVacation) return;
    onChange([...absences, { startDate, endDate, publicAsVacation: true }]);
    setSelection(emptySelection);
    setOpen(false);
    setFeedback("Ferie aggiunte. Premi «Salva disponibilità» per applicarle.");
    toggle.current?.focus();
  }

  function removePeriod(period: Absence, index: number) {
    // Eventuali duplicati identici non devono lasciare gli stessi giorni bloccati.
    const key = periodKey(period);
    const remaining = absences.filter(entry => periodKey(entry) !== key);
    const stillCovered = remaining.some(entry => entry.startDate <= period.endDate && period.startDate <= entry.endDate);
    removedIndex.current = index;
    onChange(remaining);
    setSelection(emptySelection);
    setFeedback(stillCovered
      ? "Periodo rimosso. Un altro periodo blocca ancora alcune date. Premi «Salva disponibilità» per applicare la modifica."
      : "Periodo rimosso. Premi «Salva disponibilità» per applicare la modifica.");
  }

  function removeSelectedVacation() {
    const index = periods.findIndex(period => period.publicAsVacation === true && period.startDate === startDate && period.endDate === endDate);
    if (index >= 0) removePeriod(periods[index], index);
  }

  const dayAtCursor = Temporal.PlainDate.from(cursor);
  const first = dayAtCursor.with({ day: 1 });
  const offset = first.dayOfWeek - 1;
  const weekCount = Math.ceil((offset + first.daysInMonth) / 7);
  const previousMonth = dayAtCursor.subtract({ months: 1 }).toString();
  const nextMonth = dayAtCursor.add({ months: 1 }).toString();
  const selectionNotice = !hasSelection ? "" : !complete
    ? "Indica entrambe le date per aggiungere le ferie."
    : !ordered ? "La data Al non può precedere la data Dal."
    : selectedVacation ? "Queste ferie sono già nell’elenco. Puoi rimuoverle senza aggiungerle di nuovo."
    : "Date selezionate ma non ancora aggiunte. Premi «Aggiungi ferie» per inserirle nell’elenco.";

  return (
    <div className={styles.vacations}>
      {absences.length ? (
        <>
          <p className={styles.hint}>Per cancellare un periodo, rimuovilo qui e poi premi «Salva disponibilità».</p>
          <ul ref={periodList} className={styles.periods} role="list" aria-label="Periodi di ferie e assenze">
            {periods.map((period, index) => {
              const { startDate, endDate, publicAsVacation } = period;
              const key = periodKey(period);
              const vacation = publicAsVacation === true;
              const label = startDate === endDate ? shortDate(startDate) : `${shortDate(startDate)} – ${shortDate(endDate)}`;
              return (
                <li key={key} className={styles.period}>
                  <div><strong>{vacation ? "Ferie" : "Assenza privata"}</strong><span className={styles.periodDates}>{label}</span></div>
                  <button type="button" className={`button secondary ${styles.remove}`} aria-label={`${vacation ? "Rimuovi ferie" : "Rimuovi assenza"}: ${label}`}
                    onClick={() => removePeriod(period, index)}>{vacation ? "Rimuovi ferie" : "Rimuovi assenza"}</button>
                </li>
              );
            })}
          </ul>
        </>
      ) : <p className={styles.hint}>Nessun periodo nell’elenco.</p>}

      <button type="button" className="button secondary" ref={toggle} aria-expanded={open} aria-controls={`${id}-panel`}
        onClick={() => setOpen(!open)}>{open ? "Chiudi calendario" : "Apri calendario ferie"}</button>

      <div id={`${id}-panel`} className={styles.panel} hidden={!open}>
        {open && <>
          <p id={`${id}-help`} className={styles.hint}>
            Scegli due giorni nel calendario o compila Dal e Al. Entrambe le date sono incluse; per un solo giorno, scegli due volte la stessa data.
          </p>
          <div className={styles.monthHeader}>
            <button type="button" className={`unstyled ${styles.monthButton}`} aria-label="Mese precedente"
              aria-disabled={!isCivilDate(previousMonth)} onClick={() => {
                if (isCivilDate(previousMonth)) setCursor(previousMonth);
              }}>‹</button>
            <p id={`${id}-month`} className={styles.month} aria-live="polite">
              {first.toLocaleString("it-IT", { month: "long", year: "numeric" })}
            </p>
            <button type="button" className={`unstyled ${styles.monthButton}`} aria-label="Mese successivo"
              aria-disabled={!isCivilDate(nextMonth)} onClick={() => {
                if (isCivilDate(nextMonth)) setCursor(nextMonth);
              }}>›</button>
          </div>
          <p id={`${id}-keys`} className={styles.srOnly}>Usa le frecce per spostarti tra i giorni e Pagina su o giù per cambiare mese.</p>
          <table role="grid" className={styles.grid} aria-labelledby={`${id}-month`} aria-describedby={`${id}-help ${id}-keys`}
            aria-multiselectable="true">
            <thead><tr>{weekdays.map((day) => <th key={day} scope="col" aria-label={day}>{day.slice(0, 3)}</th>)}</tr></thead>
            <tbody>
              {Array.from({ length: weekCount }, (_, week) => (
                <tr key={week}>
                  {Array.from({ length: 7 }, (_, column) => {
                    const number = week * 7 + column - offset + 1;
                    if (number < 1 || number > first.daysInMonth) return <td key={column} />;
                    const day = first.with({ day: number });
                    const date = day.toString();
                    const vacation = absences.some((a) => a.publicAsVacation === true && a.startDate <= date && date <= a.endDate);
                    const privateAbsence = absences.some((a) => a.publicAsVacation !== true && a.startDate <= date && date <= a.endDate);
                    const endpoint = date === startDate || date === endDate;
                    const selected = endpoint || (ordered && startDate < date && date < endDate);
                    const markerLabel = `${vacation ? ", ferie nell’elenco" : ""}${privateAbsence ? ", assenza privata" : ""}`;
                    return (
                      <td key={column} aria-selected={selected}>
                        <button type="button" className={`unstyled ${styles.day}`} ref={date === cursor ? activeDay : undefined}
                          data-vacation={vacation || undefined}
                          tabIndex={date === cursor ? 0 : -1} aria-current={date === today ? "date" : undefined}
                          aria-label={`${day.toLocaleString("it-IT", { dateStyle: "full" })}${markerLabel}`}
                          data-endpoint={endpoint || undefined} onClick={() => selectDay(date)}
                          onFocus={() => { if (date !== cursor) setCursor(date); }} onKeyDown={(event) => handleDayKey(event, day)}>
                          <span>{number}</span>
                          <span className={styles.markers} aria-hidden="true">{vacation && "●"}{privateAbsence && "■"}</span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className={styles.legend}>
            <span><span aria-hidden="true">● </span>Ferie nell’elenco</span>
            <span><span aria-hidden="true">■ </span>Assenza privata</span>
          </p>
          <div className={styles.fields}>
            {/* Senza un form associato, anche una data digitata solo in parte non blocca il salvataggio degli orari. */}
            <label>Dal<input type="date" form="" value={startDate} onChange={(event) => editDate("startDate", event.target.value)} /></label>
            <label>Al<input type="date" form="" value={endDate} onChange={(event) => editDate("endDate", event.target.value)} /></label>
          </div>
          <p className={styles.hint}>Dopo il salvataggio, le nuove ferie saranno visibili ai clienti come «In ferie».</p>
          <div className={styles.actions}>
            {selectedVacation
              ? <button type="button" className="button secondary" onClick={removeSelectedVacation}>Rimuovi ferie selezionate</button>
              : <button type="button" className="button" disabled={!ordered || atLimit} onClick={addVacation}>Aggiungi ferie</button>}
            {hasSelection && <button type="button" className="button quiet" onClick={() => {
              updateSelection(emptySelection);
              activeDay.current?.focus();
            }}>Annulla selezione</button>}
          </div>
        </>}
      </div>
      {atLimit && <p className={styles.hint}>La bozza può contenere al massimo {periodLimit} periodi tra ferie e assenze private.</p>}
      <p className={styles.status} role="status">
        {feedback}{feedback && selectionNotice && " "}{selectionNotice}
      </p>
    </div>
  );
}
