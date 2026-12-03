'use client'

import { useId, useState, type ComponentProps } from 'react'
import type { BookingCalendar, CalendarDay } from '@/lib/booking-calendar'
import { ActionForm } from './action-form'
import styles from './slot-select.module.css'

const weekdays = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']

function preferredDay(selectable: CalendarDay[]) {
  return selectable.find(day => day.slots.some(slot => !slot.occupied)) ?? selectable.find(day => day.slots.length) ?? selectable[0]
}

export function SlotCalendarForm({ calendar, children, ...form }: ComponentProps<typeof ActionForm> & { calendar: BookingCalendar }) {
  const inWindow = (day: CalendarDay) => day.date >= calendar.today && day.date <= calendar.lastDate
  const selectableDays = (days: CalendarDay[]) => days.filter(day => inWindow(day) && !day.onVacation)
  const [monthIndex, setMonthIndex] = useState(0)
  const [date, setDate] = useState(() => preferredDay(selectableDays(calendar.months[0].days))?.date ?? '')
  const [start, setStart] = useState('')
  const id = useId()
  const visibleIndex = Math.min(monthIndex, calendar.months.length - 1)
  const month = calendar.months[visibleIndex]
  const selectable = selectableDays(month.days)
  const activeDay = selectable.find(day => day.date === date) ?? preferredDay(selectable)
  const slots = activeDay?.slots ?? []
  const selected = activeDay?.date === date && slots.some(slot => !slot.occupied && slot.start === start) ? start : ''

  function navigate(index: number) {
    setMonthIndex(index)
    setDate(preferredDay(selectableDays(calendar.months[index].days))?.date ?? '')
    setStart('')
  }

  const picker = (
    <div className={styles.picker}>
      <div className={styles.calendar} role="group" aria-label="Scegli il giorno">
        <div className={styles.monthHeader}>
          <button className={`unstyled ${styles.navButton}`} type="button" aria-label="Mese precedente"
            aria-disabled={visibleIndex === 0} onClick={() => { if (visibleIndex > 0) navigate(visibleIndex - 1) }}>‹</button>
          <h3 className={styles.month} aria-live="polite">{month.label}</h3>
          <button className={`unstyled ${styles.navButton}`} type="button" aria-label="Mese successivo"
            aria-disabled={visibleIndex === calendar.months.length - 1}
            onClick={() => { if (visibleIndex < calendar.months.length - 1) navigate(visibleIndex + 1) }}>›</button>
        </div>
        <div className={styles.days}>
          {weekdays.map(day => <span className={styles.weekday} key={day} aria-hidden="true">{day}</span>)}
          {Array.from({ length: month.leading }, (_, index) => <span key={`pad-${index}`} aria-hidden="true" />)}
          {month.days.map(day => {
            const open = inWindow(day)
            const vacation = open && day.onVacation
            const [state, marker] = !open ? ['Fuori finestra', ' ']
              : vacation ? ['In ferie', '/']
              : day.slots.length === 0 ? ['Nessun orario', '–']
              : day.slots.every(slot => slot.occupied) ? ['Al completo', '×']
              : ['Orari liberi', '•']
            return <button key={day.date} className={`unstyled ${styles.day}`} type="button" disabled={!open || vacation}
              data-vacation={vacation || undefined}
              aria-label={`${day.label}: ${state}`} aria-pressed={day.date === activeDay?.date} aria-current={day.date === calendar.today ? 'date' : undefined}
              onClick={() => { if (day.date !== date) { setDate(day.date); setStart('') } }}>
              <span>{day.number}</span><span className={styles.marker} aria-hidden="true">{marker}</span>
            </button>
          })}
        </div>
        <p className={styles.legend}>• Orari liberi <span>× Al completo</span> <span>– Nessun orario</span> <span><span aria-hidden="true">/ </span>In ferie</span></p>
        {month.days.some(day => day.onVacation) && <p className="muted">Le date barrate sono giorni di ferie del barbiere e non sono prenotabili.</p>}
      </div>
      <div className={styles.times}>
        <h3 id={id} aria-live="polite">{activeDay?.label ?? 'Nessun giorno selezionabile in questo mese'}</h3>
        {slots.length ? (
          <fieldset className={styles.slotFieldset} aria-describedby={id}>
            <legend>Scegli l’orario</legend>
            <div className={styles.slots}>
              {slots.map(slot => (
                <label key={slot.start} className={styles.slot} data-occupied={slot.occupied}>
                  <input type="radio" name="start" value={slot.start} checked={selected === slot.start}
                    disabled={slot.occupied} required={!slot.occupied} onChange={() => setStart(slot.start)} />
                  <span>{slot.label}</span>
                  {slot.occupied && <small>Occupato</small>}
                </label>
              ))}
            </div>
          </fieldset>
        ) : activeDay && <p className="notice">Non ci sono orari per questo giorno.</p>}
      </div>
    </div>
  )

  if (!calendar.hasFree) return <div className="stack">{picker}<p className="notice">Non ci sono orari liberi nella finestra di prenotazione.</p></div>
  return <ActionForm {...form} canSubmit={!!selected}>
    {picker}
    {children}
  </ActionForm>
}
