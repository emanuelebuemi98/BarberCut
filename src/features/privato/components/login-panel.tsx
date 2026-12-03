import Link from "next/link";
import { redirect } from "next/navigation";
import { staff } from "@/server/auth/staff";
import { loginStaff } from "../actions";
import { ActionForm } from "./action-form";

export async function LoginPanel() {
  const session = await staff();
  if (session) redirect(session.role === "ADMIN" ? "/amministrazione" : "/agenda");

  return (
    <section className="card stack auth-card">
      <p className="eyebrow">Accesso riservato</p>
      <h1>Accedi a BarberCut</h1>
      <p>Accedi con nickname e password.</p>
      <ActionForm action={loginStaff} submit="Accedi">
        <label>Nickname
          <input name="nickname" required maxLength={32} autoComplete="username" autoCapitalize="none" spellCheck={false} />
        </label>
        <label>Password
          <input name="code" type="password" required maxLength={128} autoComplete="current-password" />
        </label>
      </ActionForm>
      <nav className="row" aria-label="Altri accessi">
        <Link href="/registrati" className="button secondary">Iscriviti come barbiere</Link>
      </nav>
    </section>
  );
}
