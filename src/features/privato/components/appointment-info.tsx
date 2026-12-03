import { formatSlot } from "@/server/availability";
import type { Prisma } from "@/generated/prisma/client";
import { euro } from "@/server/prices";
import { SERVICE_LABELS } from "@/server/rules";

const statuses = {
  CONFIRMED: "Confermato",
  CANCELED: "Annullato",
  COMPLETED: "Completato",
  NO_SHOW: "Mancata presentazione",
} as const;

export type AppointmentInfoData = {
  start: Date;
  end: Date;
  status: keyof typeof statuses;
  service: string;
  shampoo: boolean;
  price: Prisma.Decimal;
  origin: "ONLINE" | "MANUAL";
};

export function AppointmentInfo({ appointment }: { appointment: AppointmentInfoData }) {
  const { start, end, service, shampoo, price, status, origin } = appointment;
  const label = service === "HAIR" || service === "BEARD" || service === "COMBO" ? SERVICE_LABELS[service] : service;
  return (
    <>
      <div className="row">
        <strong>{formatSlot(start, end)}</strong>
        <span className="pill">{statuses[status]}</span>
      </div>
      <p>{label}{shampoo ? " + Shampoo" : ""} · {euro(price)} · {origin === "MANUAL" ? "Manuale" : "Online"}</p>
    </>
  );
}
