import 'server-only'
import { db } from './db'
import { buildCalendar } from '@/lib/booking-calendar'
import { addDays, localDate, localInstant, onVacation, overlaps, ROME, slotsOn, validDate } from './rules'
import { readSchedule } from './schedule'

const windowDays = 15
const day = new Intl.DateTimeFormat('it-IT', { timeZone: ROME, weekday: 'short', day: 'numeric', month: 'short' })
const time = new Intl.DateTimeFormat('it-IT', { timeZone: ROME, hour: '2-digit', minute: '2-digit' })
export const formatSlot = (start: Date, end: Date) => `${day.format(start)} · ${time.format(start)}–${time.format(end)}`

async function readAvailability(barberId: string, first: string, days: number, now: Date, excludeId?: string) {
  const client = db()
  const [barber, appointments] = await client.$transaction([
    client.barber.findUnique({ where: { id: barberId }, select: { dayOff: true, schedule: true } }),
    client.appointment.findMany({ where: { barberId, status: 'CONFIRMED', id: excludeId ? { not: excludeId } : undefined,
      start: { lt: localInstant(addDays(first, days + 1), 0, 'compatible') }, end: { gt: localInstant(first, 0, 'compatible') } }, select: { start: true, end: true } }),
  ], { isolationLevel: 'RepeatableRead' })
  if (!barber) return null
  const settings = readSchedule(barber)
  const slots = Array.from({ length: days + 1 }, (_, i) => slotsOn(addDays(first, i), settings)).flat()
    .filter(slot => slot.start > now)
    .map(slot => ({ ...slot, occupied: appointments.some(a => overlaps(slot, a)) }))
  return { settings, slots }
}

export async function availableSlots(barberId: string, options: { days?: number; date?: string; excludeId?: string } = {}) {
  const now = new Date()
  const first = options.date ?? localDate(now)
  if (!validDate(first) || first < localDate(now)) return []
  const days = options.date ? 0 : Math.min(windowDays, Math.max(0, options.days ?? windowDays))
  const availability = await readAvailability(barberId, first, days, now, options.excludeId)
  return availability?.slots.filter(slot => !slot.occupied).map(({ start, end }) => ({ start, end })) ?? []
}

export async function bookingCalendar(barberId: string, current?: { id: string; start: Date }) {
  const now = new Date()
  const today = localDate(now)
  const availability = await readAvailability(barberId, today, windowDays, now, current?.id)
  const slots = availability?.slots ?? []
  const destinations = current ? slots.filter(slot => +slot.start !== +current.start) : slots
  const byDay = Map.groupBy(destinations, slot => localDate(slot.start))
  const days = new Map([...byDay].map(([date, daySlots]) => [date, daySlots.map(({ start, end, occupied }) => ({
    start: start.toISOString(), label: `${time.format(start)}–${time.format(end)}`, occupied,
  }))]))
  return buildCalendar(today, addDays(today, windowDays), days, date => availability !== null && onVacation(date, availability.settings))
}
