import "server-only";

import { redirect } from "next/navigation";
import { staff } from "@/server/auth/staff";

export async function requireBarber() {
  const session = await staff();
  if (session?.role !== "BARBER" || !session.barberId) redirect("/login");
  return session.barberId;
}

export async function requireAdmin() {
  const session = await staff();
  if (session?.role !== "ADMIN") redirect("/login");
  return session;
}
