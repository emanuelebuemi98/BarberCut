"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { registerBarber, rotateBarberCode, signIn, signOut, staffSession } from "@/server/auth/staff";
import { deleteBarber } from "@/server/admin-barbers";
import { db } from "@/server/db";
import { book, cancel, mark, move } from "@/server/appointments";
import { updateProfile, updateSchedule } from "@/server/settings";
import { SERVICE_LABELS, localDate } from "@/server/rules";
import { requireAdmin, requireBarber } from "./lib/access";
import { parseScheduleDraft } from "@/server/schedule";
import { FormError, formFailure, parsePrice, required, text, type FormState } from "./lib/forms";

export async function loginStaff(_previous: FormState, form: FormData): Promise<FormState> {
  let role: Awaited<ReturnType<typeof signIn>>;
  try {
    const code = form.get("code");
    if (typeof code !== "string" || !code) throw new FormError("Inserisci la password.");
    role = await signIn({ nickname: required(form, "nickname", "Nickname"), code });
  } catch (error) {
    if (error instanceof FormError) return formFailure(error);
    return { error: "Accesso non riuscito. Controlla le credenziali oppure riprova più tardi." };
  }
  redirect(role === "ADMIN" ? "/amministrazione" : "/agenda");
}

export async function registerStaff(_previous: FormState, form: FormData): Promise<FormState> {
  const field = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? value : "";
  };
  try {
    await registerBarber({
      fullName: field("fullName"),
      nickname: field("nickname"),
      inviteCode: field("inviteCode"),
      code: field("code"),
      confirmation: field("confirmation"),
    });
  } catch (error) {
    return formFailure(error);
  }
  revalidatePath("/amministrazione");
  revalidatePath("/");
  redirect("/agenda");
}

export async function logout() {
  await signOut();
  redirect("/login");
}

export async function saveProfile(_previous: FormState, form: FormData): Promise<FormState> {
  const barberId = await requireBarber();
  try {
    await updateProfile(barberId, {
      fullName: required(form, "fullName", "Nome e cognome"),
      address: text(form, "address"),
      priceHair: parsePrice(form, "priceHair", SERVICE_LABELS.HAIR),
      priceBeard: parsePrice(form, "priceBeard", SERVICE_LABELS.BEARD),
      priceCombo: parsePrice(form, "priceCombo", SERVICE_LABELS.COMBO),
      priceShampoo: parsePrice(form, "priceShampoo", "Shampoo"),
    });
  } catch (error) {
    return formFailure(error);
  }
  revalidatePath("/profilo");
  revalidatePath("/agenda/nuovo");
  revalidatePath("/");
  return { success: "Profilo e listino aggiornati." };
}

export async function saveSchedule(_previous: FormState, form: FormData): Promise<FormState> {
  const session = await staffSession();
  if (session?.account.role !== "BARBER" || !session.account.barberId) redirect("/login");
  const barberId = session.account.barberId;
  let canceled: number;
  try {
    const result = await updateSchedule(barberId, parseScheduleDraft(form.get("draft")), session.token, text(form, "confirmation") || undefined);
    if (result.confirmation) return { confirmation: result.confirmation };
    canceled = result.canceled;
  } catch (error) {
    return formFailure(error);
  }
  revalidatePath("/orari");
  refreshAgenda();
  revalidatePath("/agenda/[id]", "page");
  revalidatePath("/amministrazione/barbieri/[id]/[vista]", "page");
  revalidatePath(`/prenota/${encodeURIComponent(barberId)}`);
  revalidatePath("/gestisci");
  revalidatePath("/prenotazioni");
  if (canceled === 1) return { success: "Orari e ferie salvati. Un appuntamento è stato annullato." };
  if (canceled > 1) return { success: `Orari e ferie salvati. ${canceled} appuntamenti sono stati annullati.` };
  return { success: "Orari e indisponibilità aggiornati." };
}

export async function saveAdminName(_previous: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  try {
    const fullName = required(form, "fullName", "Nome e cognome");
    if (fullName.length < 2 || fullName.length > 120) throw new FormError("Inserisci un nome completo di 2–120 caratteri.");
    const { count } = await db().staffAccount.updateMany({ where: { id: admin.id, role: "ADMIN" }, data: { fullName } });
    if (!count) throw new FormError("L’account amministratore non è più disponibile.");
  } catch (error) {
    return formFailure(error);
  }
  revalidatePath("/amministrazione");
  return { success: "Nome e cognome salvati." };
}

export async function removeBarber(targetId: string, _previous: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  try {
    await deleteBarber(targetId, required(form, "confirmation", "Nickname di conferma"));
  } catch (error) {
    return formFailure(error);
  }
  revalidatePath("/amministrazione");
  revalidatePath("/amministrazione/barbieri/[id]/[vista]", "page");
  revalidatePath(`/prenota/${encodeURIComponent(targetId)}`);
  revalidatePath("/gestisci");
  revalidatePath("/prenotazioni");
  revalidatePath("/");
  redirect("/amministrazione?esito=eliminato");
}

export async function replaceBarberCode(targetId: string): Promise<FormState> {
  await requireAdmin();
  try {
    const code = await rotateBarberCode(targetId);
    return { success: "Codice sostituito. Quello precedente non è più valido.", code };
  } catch (error) {
    return formFailure(error);
  }
}

function refreshAgenda() {
  revalidatePath("/agenda");
  revalidatePath("/agenda/nuovo");
  revalidatePath("/rubrica");
  revalidatePath("/");
}

export async function bookManually(_previous: FormState, form: FormData): Promise<FormState> {
  const barberId = await requireBarber();
  let id: string;
  try {
    const choice = required(form, "choice", "Servizio");
    const selected = /^(HAIR|BEARD|COMBO):(0|1):([^:]+)$/.exec(choice);
    if (!selected) throw new FormError("Scegli un servizio valido.");
    ({ id } = await book({
      barberId,
      start: required(form, "start", "Orario"),
      firstName: required(form, "firstName", "Nome"),
      lastName: required(form, "lastName", "Cognome"),
      phone: required(form, "phone", "Telefono"),
      service: selected[1],
      shampoo: selected[2] === "1",
      quote: selected[3],
      origin: "MANUAL",
    }));
  } catch (error) {
    return formFailure(error);
  }
  refreshAgenda();
  redirect(`/agenda/${encodeURIComponent(id)}?esito=creato`);
}

export async function moveAppointment(id: string, _previous: FormState, form: FormData): Promise<FormState> {
  const barberId = await requireBarber();
  let start: string;
  try {
    start = required(form, "start", "Nuovo orario");
    await move(id, start, { barberId });
  } catch (error) {
    return formFailure(error);
  }
  refreshAgenda();
  revalidatePath(`/agenda/${encodeURIComponent(id)}`);
  redirect(`/agenda/${encodeURIComponent(id)}?data=${localDate(new Date(start))}&esito=spostato`);
}

export async function cancelAppointment(id: string): Promise<FormState> {
  const barberId = await requireBarber();
  try {
    await cancel(id, { barberId });
  } catch (error) {
    return formFailure(error);
  }
  refreshAgenda();
  revalidatePath(`/agenda/${encodeURIComponent(id)}`);
  redirect(`/agenda/${encodeURIComponent(id)}?esito=annullato`);
}

export async function markAppointment(id: string, status: "COMPLETED" | "NO_SHOW"): Promise<FormState> {
  const barberId = await requireBarber();
  try {
    if (status !== "COMPLETED" && status !== "NO_SHOW") throw new FormError("Stato non valido.");
    await mark(id, barberId, status);
  } catch (error) {
    return formFailure(error);
  }
  refreshAgenda();
  revalidatePath(`/agenda/${encodeURIComponent(id)}`);
  redirect(`/agenda/${encodeURIComponent(id)}?esito=aggiornato`);
}
