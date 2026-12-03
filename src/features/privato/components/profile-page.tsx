import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { euroInput } from "@/server/prices";
import { SERVICE_LABELS } from "@/server/rules";
import { requireBarber } from "../lib/access";
import { ActionForm } from "./action-form";
import { StaffShell } from "./staff-shell";
import { saveProfile } from "../actions";

export async function ProfilePage() {
  const barberId = await requireBarber();
  const barber = await db().barber.findUnique({ where: { id: barberId }, include: { account: { select: { fullName: true, nickname: true } } } });
  if (!barber?.account) notFound();
  const { account } = barber;
  const prices = [
    ["priceHair", SERVICE_LABELS.HAIR, barber.priceHair],
    ["priceBeard", SERVICE_LABELS.BEARD, barber.priceBeard],
    ["priceCombo", SERVICE_LABELS.COMBO, barber.priceCombo],
    ["priceShampoo", "Shampoo (aggiunta)", barber.priceShampoo],
  ] as const;

  return (
    <StaffShell role="BARBER" active="/profilo">
      <section className="card stack">
        <h1>Profilo e listino</h1>
        <p>Nome, indirizzo e prezzi dei servizi offerti sono visibili nella pagina pubblica di prenotazione.</p>
        <ActionForm action={saveProfile} submit="Salva profilo e listino">
          <label>Nome e cognome
            <input name="fullName" required minLength={2} maxLength={120} autoComplete="name" defaultValue={account.fullName ?? ""} />
          </label>
          <label>Via e numero civico (facoltativo)
            <input name="address" maxLength={160} autoComplete="street-address" defaultValue={barber.address ?? ""} />
          </label>
          <p className="muted">Nickname di accesso: <strong>{account.nickname}</strong>. Cambiare il nome pubblico non cambia il nickname.</p>
          <h2>Prezzi in euro</h2>
          <p className="muted" id="price-help">Lascia vuoto un servizio che non offri. Gli appuntamenti già fissati mantengono il prezzo concordato.</p>
          <div className="grid">
            {prices.map(([name, label, price]) => (
              <label key={name}>{label}
                <input name={name} inputMode="decimal" aria-describedby="price-help" defaultValue={price === null ? "" : euroInput(price)} />
              </label>
            ))}
          </div>
        </ActionForm>
      </section>
    </StaffShell>
  );
}
