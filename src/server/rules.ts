import { Temporal } from '@js-temporal/polyfill'
import { parsePhoneNumberFromString } from 'libphonenumber-js/max'

export class DomainError extends Error {}
export const SERVICE_LABELS: Record<string, string> = { HAIR: 'Taglio capelli', BEARD: 'Taglio barba', COMBO: 'Capelli e barba' }
export const ROME = 'Europe/Rome'
export const localDate = (instant: Date) => Temporal.Instant.fromEpochMilliseconds(instant.getTime()).toZonedDateTimeISO(ROME).toPlainDate().toString()
export const addDays = (date: string, days: number) => Temporal.PlainDate.from(date).add({ days }).toString()
export function validDate(date: string): boolean {
  try { return /^\d{4}-\d{2}-\d{2}$/.test(date) && addDays(date, 0) === date } catch { return false }
}
export function localInstant(date: string, minute: number, disambiguation: 'reject' | 'compatible' = 'reject'): Date {
  const day = Temporal.PlainDate.from(date).add({ days: Math.floor(minute / 1440) })
  const time = new Temporal.PlainTime(Math.floor(minute % 1440 / 60), minute % 60)
  return new Date(day.toPlainDateTime(time).toZonedDateTime(ROME, { disambiguation }).epochMilliseconds)
}
export function normalizePhone(raw: string): string {
  const phone = raw.length <= 40 ? parsePhoneNumberFromString(raw.trim(), { defaultCountry: 'IT', extract: false }) : undefined
  if (!phone?.isValid() || phone.ext) throw new DomainError('Inserisci un numero di telefono valido.')
  return phone.number
}
export type Weekly = { weekday: number; startMinute: number; endMinute: number }
export type Absence = { startDate: string; endDate: string; publicAsVacation?: boolean }
export type Schedule = { dayOff: number | null; slots: Weekly[]; pauses: Weekly[]; absences: Absence[] }
export type Slot = { start: Date; end: Date }
const includesDate = (period: Absence, date: string) => period.startDate <= date && period.endDate >= date
export const onVacation = (date: string, { absences }: Pick<Schedule, 'absences'>) =>
  absences.some(a => a.publicAsVacation === true && includesDate(a, date))
export const overlaps = (a: Slot, b: Slot) => a.start < b.end && a.end > b.start
export function slotsOn(date: string, schedule: Schedule): Slot[] {
  const weekday = Temporal.PlainDate.from(date).dayOfWeek
  if (weekday === schedule.dayOff || schedule.absences.some(a => includesDate(a, date))) return []
  return schedule.slots.filter(s => s.weekday === weekday).sort((a, b) => a.startMinute - b.startMinute).flatMap(s => {
    if (schedule.pauses.some(p => p.weekday === weekday && p.startMinute < s.endMinute && p.endMinute > s.startMinute)) return []
    try { return [{ start: localInstant(date, s.startMinute), end: localInstant(date, s.endMinute) }] } catch { return [] }
  })
}
export const isOnlineDate = (date: string, now: Date) => date >= localDate(now) && date <= addDays(localDate(now), 15)
