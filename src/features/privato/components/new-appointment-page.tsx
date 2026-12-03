import { redirect } from "next/navigation";
import { requireBarber } from "../lib/access";
import { agendaDate, param, type Search } from "../lib/calendar";

export async function NewAppointmentPage({ searchParams }: { searchParams: Search }) {
  await requireBarber();
  const date = agendaDate(param(await searchParams, "data"));
  return redirect(`/agenda?data=${date}`);
}
