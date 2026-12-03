import Link from "next/link";
import { notFound } from "next/navigation";
import { availableSlots } from "@/server/availability";
import { db } from "@/server/db";
import { euro, euroAmount } from "@/server/prices";
import { SERVICE_LABELS } from "@/server/rules";
import { bookManually } from "../actions";
import { requireBarber } from "../lib/access";
import { agendaDate, calendarLabel, param, today, type Search } from "../lib/calendar";
import { ActionForm } from "./action-form";
import { PickDate, PickSlot } from "./slot-fields";
import { StaffShell } from "./staff-shell";

export async function NewAppointmentPage({ searchParams }: { searchParams: Search }) {
  const barberId = await requireBarber();
  const min = today();
  const requested = agendaDate(param(await searchParams, "data"));
  const date = requested < min ? min : requested;
  const [barber, slots] = await Promise.all([
    db().barber.findUnique({ where: { id: barberId } }),
    availableSlots(barberId, { date }),
  ]);
  if (!barber) notFound();
  const services = [["HAIR", barber.priceHair], ["BEARD", barber.priceBeard], ["COMBO", barber.priceCombo]] as const;
  const choices = services.flatMap(([service, price]) => {
    if (price === null) return [];
    const label = SERVICE_LABELS[service];
    const basic = { value: `${service}:0:${euroAmount(price)}`, label: `${label} · ${euro(price)}` };
    if (barber.priceShampoo === null) return [basic];
    const total = price.plus(barber.priceShampoo);
    return [basic, { value: `${service}:1:${euroAmount(total)}`, label: `${label} + Shampoo · ${euro(total)} (${euro(price)} + ${euro(barber.priceShampoo)})` }];
  });

  return (
    <StaffShell role="BARBER" active="/agenda">
      <section className="card stack">
        <Link href={`/agenda?data=${date}`}>Torna all’agenda</Link>
        <h1>Nuovo appuntamento manuale</h1>
        <p>Scegli una data, anche oltre i 15 giorni delle prenotazioni online.</p>
        <PickDate path="/agenda/nuovo" date={date} min={min} />
        <h2>{calendarLabel(date)}</h2>
        {choices.length === 0 && <p className="notice">Prima di prenotare, aggiungi almeno un servizio al <Link href="/profilo">listino</Link>.</p>}
        {slots.length === 0 && <p className="notice">Nessuno slot libero per questa data. Prova un altro giorno o controlla gli <Link href="/orari">orari</Link>.</p>}
        {choices.length > 0 && slots.length > 0 && (
          <ActionForm key={date} action={bookManually} submit="Conferma appuntamento">
            <PickSlot slots={slots} />
            <label>Servizio e prezzo
              <select name="choice" required defaultValue="">
                <option value="" disabled>Scegli un servizio</option>
                {choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
              </select>
            </label>
            <div className="grid">
              <label>Nome <input required name="firstName" autoComplete="off" /></label>
              <label>Cognome <input required name="lastName" autoComplete="off" /></label>
            </div>
            <label>Telefono <input required name="phone" type="tel" autoComplete="off" /></label>
            <p className="muted">Il numero può avere un solo appuntamento attivo, anche presso un altro barbiere.</p>
          </ActionForm>
        )}
      </section>
    </StaffShell>
  );
}
