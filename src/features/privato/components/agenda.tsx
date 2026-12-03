import Link from "next/link";
import { notFound } from "next/navigation";
import { formatSlot } from "@/server/availability";
import { SERVICE_LABELS } from "@/server/rules";
import { bookManually } from "../actions";
import { agendaDate, calendarLabel, param, type SearchValues } from "../lib/calendar";
import { readAgendaDay } from "../lib/calendar-data";
import { ManualBookingForm } from "./manual-booking-form";
import { MonthCalendar } from "./month-calendar";
import styles from "./month-calendar.module.css";

type AgendaSlots = NonNullable<Awaited<ReturnType<typeof readAgendaDay>>>["slots"];

function SlotInfo({ slot }: { slot: AgendaSlots[number] }) {
  const { start, end, appointment, available } = slot;
  return (
    <span>
      <strong className={styles.slotTime}>{formatSlot(start, end)}</strong>
      {appointment ? (
        <span className={styles.slotState}>
          Occupato · <strong>{appointment.firstName} {appointment.lastName}</strong><br />
          {SERVICE_LABELS[appointment.service]}{appointment.shampoo ? " + Shampoo" : ""}
        </span>
      ) : <span className={styles.slotState}>{available ? "Libero" : "Orario trascorso"}</span>}
    </span>
  );
}

export async function Agenda({ barberId, barberName, base, editable = false, query }: {
  barberId: string;
  barberName?: string;
  base: string;
  editable?: boolean;
  query: SearchValues;
}) {
  const date = agendaDate(param(query, "data"));
  const day = await readAgendaDay(barberId, date, editable);
  if (!day) notFound();
  const { slots, choices } = day;
  const free = slots.filter(slot => slot.available);
  const canBook = editable && free.length > 0 && choices.length > 0;
  // Dopo la conferma si resta sulla stessa data: il cambio degli slot azzera il form.
  const formKey = `${date}:${free.map(({ start }) => start.getTime()).join(",")}`;

  return (
    <div className={styles.layout}>
      <section className="card stack">
        <div className="section-heading">
          <p className="eyebrow">{editable ? "Calendario degli appuntamenti" : "Amministrazione · sola lettura"}</p>
          <h1>{barberName ? `Agenda di ${barberName}` : "Agenda"}</h1>
        </div>
        <MonthCalendar base={base} date={date} />
      </section>
      <section className="card stack" aria-labelledby="agenda-day">
        <div className="section-heading">
          <p className="eyebrow">Orari del giorno</p>
          <h2 id="agenda-day" className={styles.dateHeading}>{calendarLabel(date)}</h2>
        </div>
        {slots.length === 0 && <p className="notice">Nessun orario per questo giorno.</p>}
        {canBook ? (
          <ManualBookingForm key={formKey} action={bookManually} choices={choices} slots={
            <div className={styles.slots}>
              {slots.map(slot => (
                <label key={slot.appointment?.id ?? slot.start.toISOString()} className={styles.slot}
                  data-occupied={Boolean(slot.appointment) || undefined} data-past={!slot.appointment && !slot.available || undefined}>
                  <input type="radio" name="start" value={slot.start.toISOString()} disabled={!slot.available} required={slot.available} />
                  <SlotInfo slot={slot} />
                </label>
              ))}
            </div>
          } />
        ) : slots.length > 0 && (
          <ul className={styles.slots} role="list">
            {slots.map(slot => (
              <li key={slot.appointment?.id ?? slot.start.toISOString()} className={styles.slot}
                data-occupied={Boolean(slot.appointment) || undefined} data-past={!slot.appointment && !slot.available || undefined}>
                <SlotInfo slot={slot} />
              </li>
            ))}
          </ul>
        )}
        {editable && free.length === 0 && slots.length > 0 && <p className="muted">Nessun orario prenotabile per questo giorno.</p>}
        {editable && free.length > 0 && choices.length === 0 && (
          <p className="notice">Prima di prenotare, aggiungi almeno un servizio al <Link href="/profilo">listino</Link>.</p>
        )}
      </section>
    </div>
  );
}
