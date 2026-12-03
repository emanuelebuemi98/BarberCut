import { AddressBook } from "./address-book";
import { StaffShell } from "./staff-shell";
import { requireBarber } from "../lib/access";
import type { Search } from "../lib/calendar";

export async function AddressBookPage({ searchParams }: { searchParams: Search }) {
  const barberId = await requireBarber();
  return (
    <StaffShell role="BARBER" active="/rubrica">
      <AddressBook barberId={barberId} base="/rubrica" editable query={await searchParams} />
    </StaffShell>
  );
}
