import { Temporal } from '@js-temporal/polyfill'

export type CalendarSlot = { start: string; label: string; occupied: boolean }
export type CalendarDay = { date: string; label: string; number: number; onVacation: boolean; slots: CalendarSlot[] }
export type CalendarMonth = { key: string; label: string; leading: number; days: CalendarDay[] }
export type BookingCalendar = { today: string; lastDate: string; months: CalendarMonth[]; hasFree: boolean }

const monthLabel = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dayLabel = new Intl.DateTimeFormat('it-IT', { dateStyle: 'full', timeZone: 'UTC' })
const asUtcDate = (date: string) => new Date(`${date}T12:00:00Z`)

export function buildCalendar(
  today: string, lastDate: string, slotsByDay: ReadonlyMap<string, CalendarSlot[]>, isOnVacation: (date: string) => boolean = () => false,
): BookingCalendar {
  const first = Temporal.PlainDate.from(today)
  const last = Temporal.PlainDate.from(lastDate)
  const months: CalendarMonth[] = []
  let hasFree = false

  for (let month = first.with({ day: 1 }); Temporal.PlainDate.compare(month, last) <= 0; month = month.add({ months: 1 })) {
    const days = Array.from({ length: month.daysInMonth }, (_, index) => {
      const date = month.with({ day: index + 1 }).toString()
      const inWindow = date >= today && date <= lastDate
      const onVacation = inWindow && isOnVacation(date)
      const slots = inWindow && !onVacation ? slotsByDay.get(date) ?? [] : []
      if (slots.some(slot => !slot.occupied)) hasFree = true
      return { date, label: dayLabel.format(asUtcDate(date)), number: index + 1, onVacation, slots }
    })
    const key = month.toString()
    months.push({ key, label: monthLabel.format(asUtcDate(key)), leading: month.dayOfWeek - 1, days })
  }
  return { today, lastDate, months, hasFree }
}
