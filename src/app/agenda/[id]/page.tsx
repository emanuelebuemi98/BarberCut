import { AppointmentPage } from "@/features/privato/components/appointment-page";
import type { Search } from "@/features/privato/lib/calendar";

export const metadata = { title: "Dettaglio appuntamento" };

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  return <AppointmentPage params={params} searchParams={searchParams} />;
}
