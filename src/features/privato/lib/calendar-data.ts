import "server-only";

import { db } from "@/server/db";
import { euro, euroAmount } from "@/server/prices";
import { overlaps, SERVICE_LABELS, slotsOn } from "@/server/rules";
import { readSchedule } from "@/server/schedule";
import { dayBounds } from "./calendar";

const bookingFields = {
  id: true, start: true, end: true, firstName: true, lastName: true, service: true, shampoo: true,
} as const;
const detailFields = { ...bookingFields, status: true, price: true, origin: true } as const;

export function readAddressBookDay(barberId: string, date: string) {
  const { start, end } = dayBounds(date);
  return db().appointment.findMany({
    where: { barberId, status: { not: "CANCELED" }, start: { gte: start, lt: end } },
    select: detailFields,
    orderBy: [{ start: "asc" }, { id: "asc" }],
  });
}

export function readAppointment(barberId: string, id: string) {
  return db().appointment.findFirst({
    where: { barberId, id, status: { not: "CANCELED" } },
    select: detailFields,
  });
}

export async function readAgendaDay(barberId: string, date: string, editable: boolean) {
  const { start, end } = dayBounds(date);
  const client = db();
  const [barber, appointments] = await client.$transaction([
    client.barber.findUnique({
      where: { id: barberId },
      select: { schedule: true, priceHair: editable, priceBeard: editable, priceCombo: editable, priceShampoo: editable },
    }),
    client.appointment.findMany({
      where: { barberId, status: { not: "CANCELED" }, start: { lt: end }, end: { gt: start } },
      select: bookingFields,
    }),
  ], { isolationLevel: "RepeatableRead" });
  if (!barber) return null;

  const now = new Date();
  // Gli appuntamenti restano visibili all’orario originale anche se il barbiere ha cambiato gli orari.
  const unoccupied = slotsOn(date, readSchedule(barber))
    .filter(slot => !appointments.some(appointment => overlaps(slot, appointment)))
    .map(slot => ({ ...slot, appointment: null, available: slot.start > now }));
  const occupied = appointments.map(appointment => ({
    start: appointment.start, end: appointment.end, appointment, available: false,
  }));
  const slots = [...unoccupied, ...occupied].sort((a, b) => +a.start - +b.start);

  const services = [["HAIR", barber.priceHair], ["BEARD", barber.priceBeard], ["COMBO", barber.priceCombo]] as const;
  const choices = editable ? services.flatMap(([service, price]) => {
    if (!price) return [];
    const label = SERVICE_LABELS[service];
    const basic = { value: `${service}:0:${euroAmount(price)}`, label: `${label} · ${euro(price)}` };
    if (!barber.priceShampoo) return [basic];
    const total = price.plus(barber.priceShampoo);
    return [basic, { value: `${service}:1:${euroAmount(total)}`, label: `${label} + Shampoo · ${euro(total)}` }];
  }) : [];

  return { slots, choices };
}
