import Link from "next/link";
import { formatSlot } from "@/server/availability";
import { agendaDate, calendarLabel, param, type SearchValues } from "../lib/calendar";
import { readAddressBookDay } from "../lib/calendar-data";
import { AppointmentInfo } from "./appointment-info";
import { MonthCalendar } from "./month-calendar";
import styles from "./month-calendar.module.css";

export async function AddressBook({ barberId, barberName, base, editable = false, query }: {
  barberId: string;
  barberName?: string;
  base: string;
  editable?: boolean;
  query: SearchValues;
}) {
  const date = agendaDate(param(query, "data"));
  const appointments = await readAddressBookDay(barberId, date);

  return (
    <div className={styles.layout}>
      <section className="card stack">
        <div className="section-heading">
          <p className="eyebrow">{editable ? "Appuntamenti per data" : "Amministrazione · sola lettura"}</p>
          <h1>{barberName ? `Rubrica di ${barberName}` : "Rubrica"}</h1>
        </div>
        <MonthCalendar base={base} date={date} />
      </section>
      <section className="card stack" aria-labelledby="address-book-day">
        <div className="section-heading">
          <p className="eyebrow">Appuntamenti del giorno</p>
          <h2 id="address-book-day" className={styles.dateHeading}>{calendarLabel(date)}</h2>
        </div>
        {editable && param(query, "esito") === "eliminato" && <p className="notice" role="status">Appuntamento eliminato.</p>}
        {appointments.length === 0 && <p className="notice">Nessun appuntamento per questo giorno.</p>}
        {appointments.map(appointment => {
          const name = `${appointment.firstName} ${appointment.lastName}`;
          return (
            <article key={appointment.id} className="stack staff-appointment">
              <h3>{name}</h3>
              <AppointmentInfo appointment={appointment} />
              {editable && (
                <Link className="button secondary" href={`/agenda/${encodeURIComponent(appointment.id)}`} prefetch={false}
                  aria-label={`Dettagli e gestione: ${name}, ${formatSlot(appointment.start, appointment.end)}`}>Dettagli e gestione</Link>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
