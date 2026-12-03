import Link from "next/link";
import { notFound } from "next/navigation";
import { availableSlots } from "@/server/availability";
import { db } from "@/server/db";
import { localDate } from "@/server/rules";
import { cancelAppointment, markAppointment, moveAppointment } from "../actions";
import { requireBarber } from "../lib/access";
import { calendarLabel, isDate, param, today, type Search } from "../lib/calendar";
import { ActionForm } from "./action-form";
import { AppointmentInfo } from "./appointment-info";
import { PickDate, PickSlot } from "./slot-fields";
import { StaffShell } from "./staff-shell";

export async function AppointmentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const barberId = await requireBarber();
  const { id } = await params;
  const appointment = await db().appointment.findFirst({
    where: { id, barberId },
  });
  if (!appointment) notFound();

  const query = await searchParams;
  const result = param(query, "esito");
  const now = new Date();
  const min = today();
  const originalDay = localDate(appointment.start);
  const requested = param(query, "data");
  const chosen = requested && isDate(requested) ? requested : originalDay;
  const date = chosen < min ? min : chosen;
  const confirmed = appointment.status === "CONFIRMED";
  const canMove = confirmed && appointment.start > now;
  const slots = canMove
    ? (await availableSlots(barberId, { date, excludeId: appointment.id })).filter(({ start }) => start.getTime() !== appointment.start.getTime())
    : [];
  const path = `/agenda/${encodeURIComponent(appointment.id)}`;

  return (
    <StaffShell role="BARBER" active="/agenda">
      <section className="card stack">
        <Link href={`/agenda?data=${originalDay}`}>Torna all’agenda</Link>
        <h1>Appuntamento</h1>
        {result === "creato" && <p className="notice" role="status">Appuntamento creato.</p>}
        {result === "spostato" && <p className="notice" role="status">Appuntamento spostato.</p>}
        {result === "annullato" && <p className="notice" role="status">Appuntamento annullato.</p>}
        {result === "aggiornato" && <p className="notice" role="status">Stato aggiornato.</p>}
        <AppointmentInfo appointment={appointment} />
        <p>{appointment.firstName} {appointment.lastName} · <a href={`tel:${appointment.phone}`}>{appointment.phone}</a></p>
        {!confirmed && <p className="muted">Questo appuntamento fa parte dello storico.</p>}
      </section>
      {canMove && (
        <section className="card stack">
          <h2>Sposta appuntamento</h2>
          <p>Il prezzo concordato resta invariato. Se il nuovo slot non è più libero, l’orario attuale non cambia.</p>
          <PickDate path={path} date={date} min={min} />
          <p><strong>{calendarLabel(date)}</strong></p>
          {slots.length === 0 ? <p className="notice">Nessun altro slot per questa data. Prova un altro giorno.</p> : (
            <ActionForm key={date} action={moveAppointment.bind(null, appointment.id)} submit="Conferma spostamento">
              <PickSlot slots={slots} label="Nuovo orario" />
            </ActionForm>
          )}
        </section>
      )}
      {confirmed && (
        <section className="card stack">
          <h2>Stato dell’appuntamento</h2>
          {appointment.end <= now ? (
            <div className="row">
              <ActionForm action={markAppointment.bind(null, appointment.id, "COMPLETED")} submit="Segna completato" />
              <ActionForm action={markAppointment.bind(null, appointment.id, "NO_SHOW")} submit="Segna mancata presentazione" />
            </div>
          ) : (
            <>
              <p className="muted">Dopo la fine prevista potrai segnare l’appuntamento come completato o non effettuato.</p>
              <details>
                <summary>Annulla appuntamento</summary>
                <p>Confermando l’annullamento, l’appuntamento resta nello storico. Uno slot futuro torna libero se ancora prenotabile.</p>
                <ActionForm action={cancelAppointment.bind(null, appointment.id)} submit="Conferma annullamento" />
              </details>
            </>
          )}
        </section>
      )}
    </StaffShell>
  );
}
