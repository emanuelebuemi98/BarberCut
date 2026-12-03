import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { euro } from "@/server/prices";
import { SERVICE_LABELS } from "@/server/rules";
import { readSchedule } from "@/server/schedule";
import { requireAdmin } from "../lib/access";
import { calendarLabel, clockMinute, weekdays, type Search } from "../lib/calendar";
import { AddressBook } from "./address-book";
import { Agenda } from "./agenda";
import { StaffShell } from "./staff-shell";

const views = [["profilo", "Profilo"], ["agenda", "Agenda"], ["rubrica", "Rubrica"]] as const;

function scheduleRows(entries: { weekday: number; startMinute: number; endMinute: number }[]) {
  if (!entries.length) return <p className="muted">Nessuna fascia configurata.</p>;
  const byDay = Map.groupBy([...entries].sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute), entry => entry.weekday);
  return <ul className="stack" role="list">{[...byDay].map(([day, intervals]) => (
    <li key={day}><strong>{weekdays[day - 1]}:</strong> {intervals.map(s => `${clockMinute(s.startMinute)}–${clockMinute(s.endMinute)}`).join(", ")}</li>
  ))}</ul>;
}

export async function AdminBarberView({ params, searchParams }: {
  params: Promise<{ id: string; vista: string }>;
  searchParams: Search;
}) {
  await requireAdmin();
  const { id, vista } = await params;
  if (!views.some(([key]) => key === vista)) notFound();
  const barber = await db().barber.findUnique({
    where: { id, account: { is: { role: "BARBER" } } },
    select: { id: true, address: true, schedule: true, priceHair: true, priceBeard: true, priceCombo: true, priceShampoo: true,
      account: { select: { fullName: true, nickname: true } } },
  });
  if (!barber?.account) notFound();
  const name = barber.account.fullName ?? "Barbiere";
  const base = `/amministrazione/barbieri/${encodeURIComponent(barber.id)}`;
  const schedule = vista === "profilo" ? readSchedule(barber) : null;
  const prices = [[SERVICE_LABELS.HAIR, barber.priceHair], [SERVICE_LABELS.BEARD, barber.priceBeard],
    [SERVICE_LABELS.COMBO, barber.priceCombo], ["Shampoo (aggiunta)", barber.priceShampoo]] as const;

  return (
    <StaffShell role="ADMIN">
      <nav className="row" aria-label="Consultazione barbiere">
        <Link className="button quiet" href="/amministrazione">Torna ai barbieri</Link>
        {views.map(([key, label]) => <Link key={key} className="button secondary" href={`${base}/${key}`} aria-current={vista === key ? "page" : undefined}>{label}</Link>)}
      </nav>
      {vista === "agenda" && <Agenda barberId={barber.id} barberName={name} base={`${base}/agenda`} query={await searchParams} />}
      {vista === "rubrica" && <AddressBook barberId={barber.id} barberName={name} base={`${base}/rubrica`} query={await searchParams} />}
      {schedule && (
        <>
          <section className="card stack">
            <div className="section-heading"><p className="eyebrow">Profilo · sola lettura</p><h1>{name}</h1></div>
            <p>Nickname: <strong>{barber.account.nickname}</strong></p>
            <p>Indirizzo: {barber.address || "Non indicato"}</p>
            <h2>Listino</h2>
            <dl className="price-list">{prices.map(([label, price]) => <div key={label}><dt>{label}</dt><dd>{price === null ? "Non offerto" : euro(price)}</dd></div>)}</dl>
          </section>
          <section className="card stack">
            <h2>Orari e assenze</h2>
            <p>Giorno libero: {schedule.dayOff === null ? "Nessuno fisso" : weekdays[schedule.dayOff - 1]}</p>
            <h3>Slot prenotabili</h3>
            {scheduleRows(schedule.slots)}
            <h3>Pause settimanali</h3>
            {scheduleRows(schedule.pauses)}
            <h3>Assenze</h3>
            {schedule.absences.length ? <ul className="stack" role="list">{schedule.absences.map(({ startDate, endDate }, index) => (
              <li key={`${startDate}:${endDate}:${index}`}>{startDate === endDate ? calendarLabel(startDate) : `Dal ${calendarLabel(startDate)} al ${calendarLabel(endDate)}`}</li>
            ))}</ul> : <p className="muted">Nessuna assenza configurata.</p>}
          </section>
        </>
      )}
    </StaffShell>
  );
}
