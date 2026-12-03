import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { readSchedule } from "@/server/schedule";
import { saveSchedule } from "../actions";
import { requireBarber } from "../lib/access";
import { weekdays } from "../lib/calendar";
import { ScheduleEditor, type ScheduleDraft } from "./schedule-editor";
import { StaffShell } from "./staff-shell";

function groupSlots(slots: ScheduleDraft["pauses"]): ScheduleDraft["bands"] {
  const bands: ScheduleDraft["bands"] = [];
  const sorted = [...slots].sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute);
  for (const slot of sorted) {
    const duration = slot.endMinute - slot.startMinute;
    const last = bands.at(-1);
    if (last && last.weekday === slot.weekday && last.endMinute === slot.startMinute && last.duration === duration) {
      last.endMinute = slot.endMinute;
    } else {
      bands.push({ ...slot, duration });
    }
  }
  return bands;
}

export async function SchedulePage() {
  const barberId = await requireBarber();
  const barber = await db().barber.findUnique({ where: { id: barberId }, select: { dayOff: true, schedule: true } });
  if (!barber) notFound();
  const { dayOff, slots, pauses, absences } = readSchedule(barber);

  return (
    <StaffShell role="BARBER" active="/orari">
      <section className="card stack">
        <h1>Orari e assenze</h1>
        <p>Imposta la settimana tipo, le pause e le ferie. Per le ferie potrai confermare l’annullamento degli appuntamenti futuri interessati; per le altre modifiche dovrai prima risolvere gli eventuali conflitti.</p>
        <ScheduleEditor saveAction={saveSchedule} weekdays={weekdays} initialDraft={{ dayOff, bands: groupSlots(slots), pauses, absences }} />
      </section>
    </StaffShell>
  );
}
