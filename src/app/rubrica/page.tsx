import { AddressBookPage } from "@/features/privato/components/address-book-page";
import type { Search } from "@/features/privato/lib/calendar";

export const metadata = { title: "Rubrica" };

export default function Page({ searchParams }: { searchParams: Search }) {
  return <AddressBookPage searchParams={searchParams} />;
}
