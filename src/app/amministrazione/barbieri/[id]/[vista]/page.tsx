import { AdminBarberView } from "@/features/privato/components/admin-barber-view";
import type { Search } from "@/features/privato/lib/calendar";

export const metadata = { title: "Consultazione barbiere" };

export default function Page({ params, searchParams }: {
  params: Promise<{ id: string; vista: string }>;
  searchParams: Search;
}) {
  return <AdminBarberView params={params} searchParams={searchParams} />;
}
