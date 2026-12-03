import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { DomainError, type Schedule } from './rules'
import { digest } from './secrets'

type AppointmentVersion = { id: string; start: Date; end: Date }
export type ScheduleConfirmation = { token: string; count: number }

type ConfirmationScope = { barberId: string; sessionToken: string }
const fingerprint = (schedule: Schedule) => digest(JSON.stringify(schedule))
export const appointmentFingerprint = (appointments: AppointmentVersion[]) => digest(JSON.stringify(
  [...appointments].sort((a, b) => a.id.localeCompare(b.id)).map(({ id, start, end }) => [id, start.getTime(), end.getTime()]),
))

function signature(scope: ConfirmationScope, payload: string) {
  return createHmac('sha256', scope.sessionToken).update(`barbercut:ferie:v1:${scope.barberId}:${payload}`).digest('hex')
}

export function scheduleConfirmation(scope: ConfirmationScope, current: Schedule, proposed: Schedule, appointments: AppointmentVersion[], now: Date): ScheduleConfirmation {
  const expires = now.getTime() + 5 * 60_000
  const payload = `${expires}.${fingerprint(current)}.${fingerprint(proposed)}.${appointmentFingerprint(appointments)}`
  return { token: `${payload}.${signature(scope, payload)}`, count: appointments.length }
}

export function verifyScheduleConfirmation(token: string, scope: ConfirmationScope, current: Schedule, proposed: Schedule, now: Date) {
  const invalid = () => new DomainError('La conferma non è più valida. Salva di nuovo per verificare gli appuntamenti.')
  const match = /^(\d{1,15})\.([a-f0-9]{64})\.([a-f0-9]{64})\.([a-f0-9]{64})\.([a-f0-9]{64})$/.exec(token)
  if (!match) throw invalid()
  const [, expires, base, draft, appointments, mac] = match
  const expected = signature(scope, `${expires}.${base}.${draft}.${appointments}`)
  if (!timingSafeEqual(Buffer.from(mac, 'hex'), Buffer.from(expected, 'hex')) || Number(expires) <= now.getTime() || draft !== fingerprint(proposed)) throw invalid()
  if (base !== fingerprint(current)) throw new DomainError('Gli orari sono stati modificati nel frattempo. Ricarica la pagina prima di salvare.')
  return appointments
}
