import { NewAppointmentPage } from "@/features/privato/components/new-appointment-page";
import type { Search } from "@/features/privato/lib/calendar";

export const metadata = { title: "Nuovo appuntamento" };

export default function Page({ searchParams }: { searchParams: Search }) {
  return <NewAppointmentPage searchParams={searchParams} />;
}
