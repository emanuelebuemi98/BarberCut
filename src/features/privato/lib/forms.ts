import { DomainError } from "@/server/rules";
import { parseListPrice } from "@/server/prices";

export type FormState = { error?: string; success?: string; code?: string; revision?: string; confirmation?: { token: string; count: number } };
export type StaffAction = (previous: FormState, form: FormData) => Promise<FormState>;

export class FormError extends Error {}

export function text(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export function required(form: FormData, key: string, label: string) {
  const value = text(form, key);
  if (!value) throw new FormError(`Compila il campo «${label}».`);
  return value;
}

export function formFailure(error: unknown): FormState {
  if (error instanceof FormError || error instanceof DomainError) return { error: error.message };
  return { error: "Operazione non riuscita. Riprova tra poco." };
}

export function parsePrice(form: FormData, key: string, label: string) {
  const value = text(form, key);
  if (!value) return null;
  const amount = parseListPrice(value);
  if (amount === null) {
    throw new FormError(`Il prezzo di «${label}» deve essere tra 0 e 1.000 €, con al massimo due decimali.`);
  }
  return amount;
}

