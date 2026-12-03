import 'server-only'
import { z } from 'zod'
import { DomainError, validDate, type Weekly } from './rules'

const day = z.number().int().min(1).max(7)
const interval = z.object({ weekday: day, startMinute: z.number().int().min(0).max(1439), endMinute: z.number().int().min(1).max(1440) })
const period = interval.refine(p => p.startMinute < p.endMinute)
const band = interval.extend({ duration: z.number().int().min(1).max(1440) })
  .refine(b => b.endMinute - b.startMinute >= b.duration)
const absence = z.object({ startDate: z.string().refine(validDate), endDate: z.string().refine(validDate), publicAsVacation: z.boolean().optional() })
  .refine(a => a.startDate <= a.endDate)

const byTime = (a: Weekly, b: Weekly) => a.weekday - b.weekday || a.startMinute - b.startMinute || a.endMinute - b.endMinute
const byDate = (a: { startDate: string; endDate: string }, b: { startDate: string; endDate: string }) =>
  a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate)

const draftSchema = z.object({
  dayOff: day.nullable(),
  bands: z.array(band).max(336),
  pauses: z.array(period).max(100),
  absences: z.array(absence).max(100),
})

export function parseScheduleDraft(value: FormDataEntryValue | null) {
  const invalid = () => new DomainError('Controlla giorno, inizio, fine, durata e date delle ferie.')
  if (typeof value !== 'string' || value.length > 65536) throw invalid()
  let payload: unknown
  try { payload = JSON.parse(value) } catch { throw invalid() }
  const parsed = draftSchema.safeParse(payload)
  if (!parsed.success) throw invalid()
  const { bands, dayOff, pauses, absences } = parsed.data
  bands.sort(byTime)
  if (bands.some((b, i) => i > 0 && bands[i - 1].weekday === b.weekday && bands[i - 1].endMinute > b.startMinute)) {
    throw new DomainError('Le fasce di lavoro dello stesso giorno non possono sovrapporsi.')
  }
  const slots: Weekly[] = []
  for (const { weekday, startMinute, endMinute, duration } of bands) {
    for (let start = startMinute; start + duration <= endMinute; start += duration) {
      if (slots.length === 336) throw new DomainError('Puoi configurare al massimo 336 slot settimanali.')
      slots.push({ weekday, startMinute: start, endMinute: start + duration })
    }
  }
  return { dayOff, slots, pauses: pauses.sort(byTime), absences: absences.sort(byDate) }
}

export const scheduleSchema = z.object({
  dayOff: day.nullable(),
  slots: z.array(period).max(336),
  pauses: z.array(period).max(100),
  absences: z.array(absence).max(100),
}).superRefine(({ slots }, ctx) => {
  const sorted = [...slots].sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute)
  if (sorted.some((s, i) => i > 0 && sorted[i - 1].weekday === s.weekday && sorted[i - 1].endMinute > s.startMinute)) {
    ctx.addIssue({ code: 'custom', message: 'Gli slot dello stesso giorno non possono sovrapporsi.' })
  }
})

export function readSchedule(barber: { dayOff: number | null; schedule: unknown }) {
  const settings = barber.schedule
  const result = scheduleSchema.safeParse({ ...(settings && typeof settings === 'object' ? settings : {}), dayOff: barber.dayOff })
  if (!result.success) throw new DomainError('Gli orari salvati non sono validi. Controlla la configurazione del barbiere.')
  return result.data
}
