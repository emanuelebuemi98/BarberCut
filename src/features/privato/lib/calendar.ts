import { Temporal } from "@js-temporal/polyfill";
import { localDate } from "@/server/rules";

const zone = "Europe/Rome";
export const weekdays = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];

const dateLabel = new Intl.DateTimeFormat("it-IT", { dateStyle: "full", timeZone: zone });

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

export function midnight(date: Temporal.PlainDate) {
  return new Date(date.toZonedDateTime(zone).epochMilliseconds);
}

export function calendarLabel(date: string) {
  return dateLabel.format(midnight(Temporal.PlainDate.from(date)));
}

export function agendaRange(date: string, week: boolean) {
  const selected = Temporal.PlainDate.from(date);
  const first = week ? selected.subtract({ days: selected.dayOfWeek - 1 }) : selected;
  const length = week ? 7 : 1;
  const days = Array.from({ length }, (_, day) => first.add({ days: day }).toString()).filter(isDate);
  return {
    start: midnight(first),
    end: midnight(first.add({ days: length })),
    previous: first.subtract({ days: length }).toString(),
    next: first.add({ days: length }).toString(),
    days,
  };
}

export function clockMinute(minute: number) {
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}
