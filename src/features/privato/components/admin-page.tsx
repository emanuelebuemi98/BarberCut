import Link from "next/link";
import { db } from "@/server/db";
import { removeBarber, replaceBarberCode, saveAdminName } from "../actions";
import { param, type Search } from "../lib/calendar";
import { ActionForm } from "./action-form";
import { StaffShell } from "./staff-shell";
import { requireAdmin } from "../lib/access";

export async function AdminPage({ searchParams }: { searchParams: Search }) {
  const admin = await requireAdmin();
  const deleted = param(await searchParams, "esito") === "eliminato";
  const barbers = await db().barber.findMany({
    where: { account: { is: { role: "BARBER" } } },
    select: { id: true, account: { select: { fullName: true, nickname: true } } },
    orderBy: [{ account: { fullName: "asc" } }, { account: { nickname: "asc" } }],
  });

  return (
    <StaffShell role="ADMIN" active="/amministrazione">
      <section className="card stack">
        <div className="section-heading">
          <p className="eyebrow">Accesso amministratore</p>
          <h1>Amministrazione</h1>
        </div>
        <p className="muted">I barbieri si iscrivono con il tuo codice d’invito. Qui puoi consultare profili, agende e rubriche, ripristinare l’accesso o eliminare un barbiere.</p>
      </section>
      <section className="card stack" aria-labelledby="admin-profile-title">
        <h2 id="admin-profile-title">Il mio profilo</h2>
        <ActionForm action={saveAdminName} submit="Salva nome e cognome">
          <label>Nome e cognome
            <input name="fullName" defaultValue={admin.fullName ?? ""} required minLength={2} maxLength={120} autoComplete="name" />
          </label>
        </ActionForm>
      </section>
      {deleted && <p className="notice" role="status">Barbiere e dati collegati eliminati.</p>}
      <section className="stack">
        <h2>Barbieri</h2>
        {barbers.length === 0 && <p className="muted">Nessun barbiere registrato.</p>}
        {barbers.map((barber) => {
          const account = barber.account;
          if (!account) return null;
          const name = account.fullName ?? "Barbiere";
          const base = `/amministrazione/barbieri/${encodeURIComponent(barber.id)}`;
          return (
            <article key={barber.id} className="card stack">
              <header className="staff-title">
                <div className="section-heading">
                  <h3>{name}</h3>
                  <p className="muted">Nickname: {account.nickname}</p>
                </div>
                <div className="row">
                  <Link className="button secondary" href={`${base}/profilo`} aria-label={`Profilo di ${name}`}>Profilo</Link>
                  <Link className="button secondary" href={`${base}/agenda`} aria-label={`Agenda di ${name}`}>Agenda</Link>
                  <Link className="button secondary" href={`${base}/rubrica`} aria-label={`Rubrica di ${name}`}>Rubrica</Link>
                </div>
              </header>
              <details className="staff-details">
                <summary>Sostituisci il codice personale</summary>
                <div className="stack">
                  <p>Il codice precedente non consentirà più di accedere. Dovrai consegnare quello nuovo al barbiere.</p>
                  <ActionForm action={replaceBarberCode.bind(null, barber.id)} submit="Conferma sostituzione del codice" />
                </div>
              </details>
              <details className="staff-details destructive">
                <summary>Elimina barbiere</summary>
                <ActionForm action={removeBarber.bind(null, barber.id)} submit="Elimina definitivamente" destructive>
                  <p>Verranno eliminati il profilo di {name}, l’account, le sessioni e tutti gli appuntamenti, compresi quelli futuri, con i relativi recapiti e link privati. Non si può annullare.</p>
                  <label>Digita <strong>{account.nickname}</strong> per confermare
                    <input name="confirmation" required maxLength={32} autoComplete="off" autoCapitalize="none" spellCheck={false} />
                  </label>
                </ActionForm>
              </details>
            </article>
          );
        })}
      </section>
    </StaffShell>
  );
}
