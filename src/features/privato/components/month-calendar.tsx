import { Temporal } from "@js-temporal/polyfill";
import Link from "next/link";
import { calendarLabel, isDate, today, weekdays } from "../lib/calendar";
import styles from "./month-calendar.module.css";

export function MonthCalendar({ date, base }: { date: string; base: string }) {
  const selected = Temporal.PlainDate.from(date);
  const first = selected.with({ day: 1 });
  const offset = first.dayOfWeek - 1;
  const weeks = Math.ceil((offset + first.daysInMonth) / 7);
  const previous = selected.subtract({ months: 1 }).toString();
  const next = selected.add({ months: 1 }).toString();
  const current = today();
  const href = (day: string) => `${base}?data=${day}`;

  return (
    <div className={styles.calendar}>
      <nav className={styles.monthHeader} aria-label="Navigazione del calendario">
        {isDate(previous) ? (
          <Link className={styles.monthButton} href={href(previous)} aria-label="Mese precedente" prefetch={false} scroll={false}>‹</Link>
        ) : <span />}
        <h2 id="staff-calendar-month" className={styles.month} aria-live="polite">{first.toLocaleString("it-IT", { month: "long", year: "numeric" })}</h2>
        {isDate(next) ? (
          <Link className={styles.monthButton} href={href(next)} aria-label="Mese successivo" prefetch={false} scroll={false}>›</Link>
        ) : <span />}
      </nav>
      <table className={styles.days} aria-labelledby="staff-calendar-month">
        <thead><tr>{weekdays.map(day => <th key={day} scope="col" aria-label={day}>{day.slice(0, 3)}</th>)}</tr></thead>
        <tbody>
          {Array.from({ length: weeks }, (_, week) => (
            <tr key={week}>
              {Array.from({ length: 7 }, (_, column) => {
                const number = week * 7 + column - offset + 1;
                if (number < 1 || number > first.daysInMonth) return <td key={column} />;
                const day = first.with({ day: number }).toString();
                return (
                  <td key={column}>
                    <Link className={styles.day} href={href(day)} aria-current={day === date ? "true" : undefined}
                      data-today={day === current || undefined} aria-label={`${calendarLabel(day)}${day === current ? ", oggi" : ""}`}
                      prefetch={false} scroll={false}>{number}</Link>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <Link className={`button quiet ${styles.today}`} href={href(current)} prefetch={false} scroll={false}>Vai a oggi</Link>
    </div>
  );
}
