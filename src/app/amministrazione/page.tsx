import { AdminPage } from "@/features/privato/components/admin-page";
import type { Search } from "@/features/privato/lib/calendar";

export const metadata = { title: "Amministrazione" };

export default function Page({ searchParams }: { searchParams: Search }) {
  return <AdminPage searchParams={searchParams} />;
}
