import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { DomainError } from './rules'
import type { SavedSchedule } from './schedule'
import { digest } from './secrets'

type AppointmentVersion = { id: string; start: Date; end: Date }
export type ScheduleConfirmation = { token: string; count: number }

type ConfirmationScope = { barberId: string; sessionToken: string }
// Ricostruisce l’ordine canonico delle chiavi anche dopo il passaggio in JSONB.
export const scheduleRevision = ({ dayOff, slots, pauses, absences, week }: SavedSchedule) => digest(JSON.stringify({
  dayOff,
  slots: slots.map(({ weekday, startMinute, endMinute }) => [weekday, startMinute, endMinute]),
  pauses: pauses.map(({ weekday, startMinute, endMinute }) => [weekday, startMinute, endMinute]),
  absences: absences.map(({ startDate, endDate, publicAsVacation }) => [startDate, endDate, publicAsVacation === true]),
  week: week ? [week.days, week.startMinute, week.endMinute, week.duration, week.lunch ? [week.lunch.startMinute, week.lunch.endMinute] : null] : null,
}))
export const appointmentFingerprint = (appointments: AppointmentVersion[]) => digest(JSON.stringify(
  [...appointments].sort((a, b) => a.id.localeCompare(b.id)).map(({ id, start, end }) => [id, start.getTime(), end.getTime()]),
))

function signature(scope: ConfirmationScope, payload: string) {
  return createHmac('sha256', scope.sessionToken).update(`barbercut:ferie:v1:${scope.barberId}:${payload}`).digest('hex')
}

export function scheduleConfirmation(scope: ConfirmationScope, current: SavedSchedule, proposed: SavedSchedule, appointments: AppointmentVersion[], now: Date): ScheduleConfirmation {
  const expires = now.getTime() + 5 * 60_000
  const payload = `${expires}.${scheduleRevision(current)}.${scheduleRevision(proposed)}.${appointmentFingerprint(appointments)}`
  return { token: `${payload}.${signature(scope, payload)}`, count: appointments.length }
}

export function verifyScheduleConfirmation(token: string, scope: ConfirmationScope, current: SavedSchedule, proposed: SavedSchedule, now: Date) {
  const invalid = () => new DomainError('La conferma non è più valida. Salva di nuovo per verificare gli appuntamenti.')
  const match = /^(\d{1,15})\.([a-f0-9]{64})\.([a-f0-9]{64})\.([a-f0-9]{64})\.([a-f0-9]{64})$/.exec(token)
  if (!match) throw invalid()
  const [, expires, base, draft, appointments, mac] = match
  const expected = signature(scope, `${expires}.${base}.${draft}.${appointments}`)
  if (!timingSafeEqual(Buffer.from(mac, 'hex'), Buffer.from(expected, 'hex')) || Number(expires) <= now.getTime() || draft !== scheduleRevision(proposed)) throw invalid()
  if (base !== scheduleRevision(current)) throw new DomainError('Gli orari sono stati modificati nel frattempo. Ricarica la pagina prima di salvare.')
  return appointments
}
