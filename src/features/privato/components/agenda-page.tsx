import { Agenda } from "./agenda";
import { StaffShell } from "./staff-shell";
import { requireBarber } from "../lib/access";
import type { Search } from "../lib/calendar";

export async function AgendaPage({ searchParams }: { searchParams: Search }) {
  const barberId = await requireBarber();
  return (
    <StaffShell role="BARBER" active="/agenda">
      <Agenda barberId={barberId} base="/agenda" editable query={await searchParams} />
    </StaffShell>
  );
}
