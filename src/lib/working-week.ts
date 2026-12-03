import type { Schedule, Weekly } from '@/server/rules'

export type WeekTemplate = {
  days: number[]
  startMinute: number
  endMinute: number
  duration: number
  lunch: { startMinute: number; endMinute: number } | null
}

export const WEEKLY_SLOT_LIMIT = 336

export function compileWeek(template: WeekTemplate) {
  return compileWeekWithPolicy(template, true)
}

function compileWeekWithPolicy({ days, startMinute, endMinute, duration, lunch }: WeekTemplate, includeClosingSlot: boolean) {
  if (days.some(day => !Number.isInteger(day) || day < 1 || day > 7) || new Set(days).size !== days.length) {
    return { error: 'Controlla i giorni lavorativi.' } as const
  }
  if (!Number.isInteger(startMinute) || !Number.isInteger(endMinute) || startMinute < 0 || endMinute > 1440 || startMinute >= endMinute) {
    return { error: 'La chiusura deve essere dopo l’apertura.' } as const
  }
  if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
    return { error: 'Indica una durata intera tra 1 e 1440 minuti.' } as const
  }
  if (lunch && (!Number.isInteger(lunch.startMinute) || !Number.isInteger(lunch.endMinute) ||
    lunch.startMinute <= startMinute || lunch.endMinute >= endMinute || lunch.startMinute >= lunch.endMinute)) {
    return { error: 'La pausa deve iniziare e finire all’interno dell’orario di lavoro.' } as const
  }

  const ranges = lunch ? [[startMinute, lunch.startMinute], [lunch.endMinute, endMinute]] : [[startMinute, endMinute]]
  const fullSlots = ranges.reduce((sum, [start, end]) => sum + Math.floor((end - start) / duration), 0)
  const closingMinutes = includeClosingSlot ? (endMinute - (lunch?.endMinute ?? startMinute)) % duration : 0
  if (days.length && !fullSlots) return { error: 'Nell’orario di lavoro deve entrare almeno un appuntamento intero.' } as const
  if ((fullSlots + Number(closingMinutes > 0)) * days.length > WEEKLY_SLOT_LIMIT) {
    return { error: `Puoi impostare al massimo ${WEEKLY_SLOT_LIMIT} slot settimanali.` } as const
  }

  const slots: Weekly[] = []
  const pauses: Weekly[] = []
  for (const weekday of [...days].sort((a, b) => a - b)) {
    for (const [start, end] of ranges) {
      for (let minute = start; minute + duration <= end; minute += duration) {
        slots.push({ weekday, startMinute: minute, endMinute: minute + duration })
      }
    }
    if (closingMinutes) slots.push({ weekday, startMinute: endMinute - closingMinutes, endMinute })
    if (lunch) pauses.push({ weekday, ...lunch })
  }
  return { slots, pauses }
}

export function closingSlotsMissing(template: WeekTemplate, schedule: Pick<Schedule, 'slots' | 'pauses' | 'dayOff'>) {
  const compiled = compileWeek(template)
  return !('error' in compiled) && compiled.slots.length > schedule.slots.length && matchesWeek(template, schedule)
}

function sameIntervals(a: Weekly[], b: Weekly[]) {
  const keys = (entries: Weekly[]) => entries.map(s => `${s.weekday}:${s.startMinute}:${s.endMinute}`).sort().join('|')
  return a.length === b.length && keys(a) === keys(b)
}

export function matchesWeek(template: WeekTemplate, schedule: Pick<Schedule, 'slots' | 'pauses' | 'dayOff'>) {
  if (schedule.dayOff !== null && template.days.includes(schedule.dayOff)) return false
  const matches = (compiled: ReturnType<typeof compileWeek>) => !('error' in compiled) &&
    sameIntervals(compiled.slots, schedule.slots) && sameIntervals(compiled.pauses, schedule.pauses)
  return matches(compileWeek(template)) || matches(compileWeekWithPolicy(template, false))
}

export function inferWeek(schedule: Schedule): WeekTemplate | null {
  const days = [...new Set(schedule.slots.map(slot => slot.weekday))].sort((a, b) => a - b)
  if (!days.length) return null
  const slots = schedule.slots.filter(slot => slot.weekday === days[0]).sort((a, b) => a.startMinute - b.startMinute)
  const first = slots[0]
  const last = slots.at(-1)
  if (!last) return null
  const lunch = schedule.pauses.find(pause => pause.weekday === days[0])
  const template = {
    days, startMinute: first.startMinute, endMinute: last.endMinute, duration: first.endMinute - first.startMinute,
    lunch: lunch ? { startMinute: lunch.startMinute, endMinute: lunch.endMinute } : null,
  }
  return matchesWeek(template, schedule) ? template : null
}
