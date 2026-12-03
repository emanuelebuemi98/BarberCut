import { AgendaPage } from "@/features/privato/components/agenda-page";
import type { Search } from "@/features/privato/lib/calendar";

export const metadata = { title: "Agenda" };

export default function Page({ searchParams }: { searchParams: Search }) {
  return <AgendaPage searchParams={searchParams} />;
}
