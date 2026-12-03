import Link from "next/link";
import { notFound } from "next/navigation";
import { availableSlots } from "@/server/availability";
import { localDate } from "@/server/rules";
import { cancelAppointment, markAppointment, moveAppointment } from "../actions";
import { requireBarber } from "../lib/access";
import { calendarLabel, isDate, param, type Search } from "../lib/calendar";
import { readAppointment } from "../lib/calendar-data";
import { ActionForm } from "./action-form";
import { AppointmentInfo } from "./appointment-info";
import { PickDate, PickSlot } from "./slot-fields";
import { StaffShell } from "./staff-shell";

export async function AppointmentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const barberId = await requireBarber();
  const { id } = await params;
  const appointment = await readAppointment(barberId, id);
  if (!appointment) notFound();

  const query = await searchParams;
  const result = param(query, "esito");
  const now = new Date();
  const min = localDate(now);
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
    <StaffShell role="BARBER" active="/rubrica">
      <section className="card stack">
        <Link href={`/rubrica?data=${originalDay}`}>Torna alla rubrica</Link>
        <h1>Appuntamento</h1>
        {result === "spostato" && <p className="notice" role="status">Appuntamento spostato.</p>}
        {result === "aggiornato" && <p className="notice" role="status">Stato aggiornato.</p>}
        <h2>{appointment.firstName} {appointment.lastName}</h2>
        <AppointmentInfo appointment={appointment} />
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
              <details className="destructive staff-details">
                <summary>Elimina appuntamento</summary>
                <div className="stack">
                  <p>L’appuntamento verrà eliminato dalla rubrica. Se l’orario è ancora prenotabile, tornerà libero.</p>
                  <ActionForm action={cancelAppointment.bind(null, appointment.id)} submit="Conferma eliminazione" destructive />
                </div>
              </details>
            </>
          )}
        </section>
      )}
    </StaffShell>
  );
}
