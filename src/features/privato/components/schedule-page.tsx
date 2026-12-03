import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { readSchedule } from "@/server/schedule";
import { scheduleRevision } from "@/server/schedule-confirmation";
import { saveSchedule } from "../actions";
import { requireBarber } from "../lib/access";
import { today, weekdays } from "../lib/calendar";
import { ScheduleEditor } from "./schedule-editor";
import { StaffShell } from "./staff-shell";

export async function SchedulePage() {
  const barberId = await requireBarber();
  const barber = await db().barber.findUnique({ where: { id: barberId }, select: { schedule: true } });
  if (!barber) notFound();
  const schedule = readSchedule(barber);

  return (
    <StaffShell role="BARBER" active="/orari">
      <section className="card stack">
        <h1>Disponibilità</h1>
        <p>Organizza la settimana di lavoro e le ferie. Gli appuntamenti già confermati non vengono spostati automaticamente.</p>
        <ScheduleEditor saveAction={saveSchedule} weekdays={weekdays} today={today()} schedule={schedule} initialRevision={scheduleRevision(schedule)} />
      </section>
    </StaffShell>
  );
}
