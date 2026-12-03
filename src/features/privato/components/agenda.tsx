import Link from "next/link";
import { db } from "@/server/db";
import { localDate } from "@/server/rules";
import { agendaDate, agendaRange, calendarLabel, isDate, param, today, type SearchValues } from "../lib/calendar";
import { AppointmentInfo } from "./appointment-info";

export async function Agenda({ barberId, barberName, base, editable = false, query }: {
  barberId: string;
  barberName?: string;
  base: string;
  editable?: boolean;
  query: SearchValues;
}) {
  const date = agendaDate(param(query, "data"));
  const week = param(query, "vista") === "settimana";
  const { start, end, previous, next, days } = agendaRange(date, week);
  const appointments = await db().appointment.findMany({
    where: { barberId, start: { gte: start, lt: end } },
    orderBy: { start: "asc" },
  });
  const byDate = new Map<string, typeof appointments>();
  for (const appointment of appointments) {
    const day = localDate(appointment.start);
    const current = byDate.get(day);
    if (current) current.push(appointment);
    else byDate.set(day, [appointment]);
  }

  function href(day: string, weekly = week) {
    return `${base}?data=${day}&vista=${weekly ? "settimana" : "giorno"}`;
  }

  return (
    <>
      <section className="card stack agenda-panel">
        <header className="staff-title">
          <div className="section-heading">
            <p className="eyebrow">{barberName ? "Amministrazione · sola lettura" : "Appuntamenti"}</p>
            <h1>{barberName ? `Agenda di ${barberName}` : "Agenda"}</h1>
          </div>
          {editable && <Link className="button" href={`/agenda/nuovo?data=${date}`}>Nuovo appuntamento</Link>}
        </header>
        <div className="agenda-filters">
          <nav className="agenda-views" aria-label="Vista dell’agenda">
            <Link className="button quiet" href={href(date, false)} aria-current={!week ? "page" : undefined}>Giorno</Link>
            <Link className="button quiet" href={href(date, true)} aria-current={week ? "page" : undefined}>Settimana</Link>
          </nav>
          <form action={base} className="agenda-date">
            <input type="hidden" name="vista" value={week ? "settimana" : "giorno"} />
            <label>Vai a una data
              <input name="data" type="date" defaultValue={date} key={date} required />
            </label>
            <button className="button secondary" type="submit">Mostra</button>
          </form>
        </div>
        <nav className="row agenda-period" aria-label="Periodo dell’agenda">
          {isDate(previous) && <Link className="button secondary" href={href(previous)}>{week ? "Settimana precedente" : "Giorno precedente"}</Link>}
          <Link className="button quiet" href={href(today())}>Oggi</Link>
          {isDate(next) && <Link className="button secondary" href={href(next)}>{week ? "Settimana successiva" : "Giorno successivo"}</Link>}
        </nav>
      </section>
      <div className="stack">
        {days.map((day) => (
          <section key={day} className="card stack agenda-day">
            <h2>{calendarLabel(day)}</h2>
            {!byDate.has(day) && <p className="muted">Nessun appuntamento.</p>}
            {byDate.get(day)?.map((appointment) => (
              <article key={appointment.id} className="stack staff-appointment">
                <AppointmentInfo appointment={appointment} />
                <p>{appointment.firstName} {appointment.lastName} · <a href={`tel:${appointment.phone}`}>{appointment.phone}</a></p>
                {editable && <Link className="button secondary" href={`/agenda/${encodeURIComponent(appointment.id)}`}>Dettagli e gestione</Link>}
              </article>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
