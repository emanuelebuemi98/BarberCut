import 'server-only'
import { z } from 'zod'
import { compileWeek, matchesWeek, WEEKLY_SLOT_LIMIT } from '@/lib/working-week'
import { DomainError, validDate } from './rules'

const day = z.number().int().min(1).max(7)
const interval = z.object({ startMinute: z.number().int().min(0).max(1439), endMinute: z.number().int().min(1).max(1440) })
const period = interval.extend({ weekday: day }).refine(p => p.startMinute < p.endMinute)
const absence = z.object({ startDate: z.string().refine(validDate), endDate: z.string().refine(validDate), publicAsVacation: z.boolean().optional() })
  .refine(a => a.startDate <= a.endDate)
const absences = z.array(absence).max(100)
const weekTemplate = interval.extend({
  days: z.array(day).max(7),
  duration: z.number().int().min(1).max(1440),
  lunch: interval.nullable(),
})

const draftSchema = z.object({
  revision: z.string().regex(/^[a-f0-9]{64}$/),
  week: weekTemplate.nullable(), // null: conserva orari, pause e riposo già salvati
  absences,
})

export function parseScheduleDraft(value: FormDataEntryValue | null) {
  const invalid = () => new DomainError('Controlla gli orari, la durata e le date dei periodi di ferie.')
  if (typeof value !== 'string' || value.length > 65536) throw invalid()
  let payload: unknown
  try { payload = JSON.parse(value) } catch { throw invalid() }
  const parsed = draftSchema.safeParse(payload)
  if (!parsed.success) throw invalid()
  return parsed.data
}

export type ScheduleDraft = z.infer<typeof draftSchema>

export const scheduleSchema = z.object({
  dayOff: day.nullable(),
  slots: z.array(period).max(WEEKLY_SLOT_LIMIT),
  pauses: z.array(period).max(100),
  absences,
  week: weekTemplate.optional(),
}).superRefine((schedule, ctx) => {
  const sorted = [...schedule.slots].sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute)
  if (sorted.some((s, i) => i > 0 && sorted[i - 1].weekday === s.weekday && sorted[i - 1].endMinute > s.startMinute)) {
    ctx.addIssue({ code: 'custom', message: 'Gli slot dello stesso giorno non possono sovrapporsi.' })
  }
  if (schedule.week && !matchesWeek(schedule.week, schedule)) {
    ctx.addIssue({ code: 'custom', message: 'La settimana tipo non coincide con gli orari disponibili.' })
  }
})

export type SavedSchedule = z.infer<typeof scheduleSchema>

export function readSchedule(barber: { schedule: unknown }) {
  const settings = barber.schedule
  const result = scheduleSchema.safeParse({ dayOff: null, ...(settings && typeof settings === 'object' ? settings : {}) })
  if (!result.success) throw new DomainError('Gli orari salvati non sono validi. Controlla la configurazione del barbiere.')
  return result.data
}

export function resolveSchedule(current: SavedSchedule, draft: ScheduleDraft): SavedSchedule {
  if (draft.week === null) return { ...current, absences: draft.absences }
  const week = { ...draft.week, days: [...draft.week.days].sort((a, b) => a - b) }
  const compiled = compileWeek(week)
  if ('error' in compiled) throw new DomainError(compiled.error)
  return { dayOff: null, slots: compiled.slots, pauses: compiled.pauses, absences: draft.absences, week }
}
