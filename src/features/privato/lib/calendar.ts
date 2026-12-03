import { Temporal } from "@js-temporal/polyfill";
import { localDate, ROME } from "@/server/rules";

export const weekdays = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];

const dateLabel = new Intl.DateTimeFormat("it-IT", { dateStyle: "full", timeZone: ROME });

export type Search = Promise<Record<string, string | string[] | undefined>>;
export type SearchValues = Awaited<Search>;

export function param(query: SearchValues, key: string) {
  const value = query[key];
  return typeof value === "string" ? value : undefined;
}

export function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return false;
  try {
    return Temporal.PlainDate.from(value).toString() === value;
  } catch {
    return false;
  }
}

export function today() {
  return localDate(new Date());
}

export function agendaDate(value?: string) {
  return value && isDate(value) ? value : today();
}

function midnight(date: Temporal.PlainDate) {
  return new Date(date.toZonedDateTime(ROME).epochMilliseconds);
}

export function calendarLabel(date: string) {
  return dateLabel.format(midnight(Temporal.PlainDate.from(date)));
}

export function dayBounds(date: string) {
  const day = Temporal.PlainDate.from(date);
  return { start: midnight(day), end: midnight(day.add({ days: 1 })) };
}

export function clockMinute(minute: number) {
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}
