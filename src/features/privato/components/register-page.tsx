import Link from "next/link";
import { redirect } from "next/navigation";
import { staff } from "@/server/auth/staff";
import { registerStaff } from "../actions";
import { ActionForm } from "./action-form";

export async function RegisterPage() {
  if ((await staff())?.role === "BARBER") redirect("/agenda");

  return (
    <section className="card stack auth-card">
      <p className="eyebrow">Area barbieri</p>
      <h1>Iscriviti come barbiere</h1>
      <p>Usa l’invito dell’amministratore e scegli una password diversa dall’invito.</p>
      <ActionForm action={registerStaff} submit="Iscriviti e accedi">
        <label>Nome e cognome
          <input name="fullName" required minLength={2} maxLength={120} autoComplete="name" />
        </label>
        <label>Nickname
          <input name="nickname" required minLength={3} maxLength={32} pattern="[A-Za-z0-9][A-Za-z0-9_\x2D]{2,31}" autoComplete="username" autoCapitalize="none" spellCheck={false} aria-describedby="nickname-hint" />
        </label>
        <p id="nickname-hint" className="muted">3–32 caratteri. Inizia con una lettera o un numero; puoi usare anche _ e -.</p>
        <label>Codice di invito
          <input name="inviteCode" type="password" required minLength={12} autoComplete="off" />
        </label>
        <label>Password
          <input name="code" type="password" required minLength={12} maxLength={128} autoComplete="new-password" aria-describedby="password-hint" />
        </label>
        <p id="password-hint" className="muted">12–128 caratteri, senza spazi all’inizio o alla fine.</p>
        <label>Conferma password
          <input name="confirmation" type="password" required minLength={12} maxLength={128} autoComplete="new-password" />
        </label>
      </ActionForm>
      <nav className="row" aria-label="Altri accessi">
        <Link href="/login" className="button secondary">Torna all’accesso barbieri</Link>
      </nav>
    </section>
  );
}
