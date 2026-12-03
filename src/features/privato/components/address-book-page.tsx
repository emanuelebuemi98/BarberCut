import { AddressBook } from "./address-book";
import { StaffShell } from "./staff-shell";
import { requireBarber } from "../lib/access";

export async function AddressBookPage() {
  const barberId = await requireBarber();
  return (
    <StaffShell role="BARBER" active="/rubrica">
      <AddressBook barberId={barberId} editable />
    </StaffShell>
  );
}
