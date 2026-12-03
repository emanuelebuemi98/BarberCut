import Link from "next/link";
import { db } from "@/server/db";
import { AppointmentInfo } from "./appointment-info";

export async function AddressBook({ barberId, barberName, editable = false }: {
  barberId: string;
  barberName?: string;
  editable?: boolean;
}) {
  const appointments = await db().appointment.findMany({
    where: { barberId },
    select: { id: true, phone: true, firstName: true, lastName: true, start: true, end: true, status: true, service: true, shampoo: true, price: true, origin: true },
    orderBy: [{ start: "desc" }, { createdAt: "desc" }, { id: "asc" }],
  });
  const collator = new Intl.Collator("it");
  const contacts = [...Map.groupBy(appointments, appointment => appointment.phone).values()]
    .map(entries => ({ ...entries[0], appointments: entries }))
    .sort((a, b) => collator.compare(a.lastName, b.lastName) || collator.compare(a.firstName, b.firstName));

  return (
    <>
      <section className="card stack">
        <div className="section-heading">
          <p className="eyebrow">{barberName ? "Amministrazione · sola lettura" : "Contatti"}</p>
          <h1>{barberName ? `Rubrica di ${barberName}` : "Rubrica"}</h1>
        </div>
        <p className="muted">La rubrica si compila con le prenotazioni online e gli appuntamenti inseriti a mano. Lo storico riguarda solo questo barbiere.</p>
        {contacts.length === 0 && <p className="notice">Nessun contatto in rubrica.</p>}
      </section>
      <div className="stack">
        {contacts.map((contact) => (
          <article key={contact.id} className="card stack contact-card">
            <header className="staff-title">
              <h2>{contact.firstName} {contact.lastName}</h2>
              <a className="button secondary" href={`tel:${contact.phone}`}>{contact.phone}</a>
            </header>
            <details className="staff-details">
              <summary>Storico appuntamenti ({contact.appointments.length})</summary>
              <div className="stack">
                {contact.appointments.map((appointment) => (
                  <div className="stack staff-appointment" key={appointment.id}>
                    <AppointmentInfo appointment={appointment} />
                    {editable && <Link className="button secondary" href={`/agenda/${encodeURIComponent(appointment.id)}`}>Apri appuntamento</Link>}
                  </div>
                ))}
              </div>
            </details>
          </article>
        ))}
      </div>
    </>
  );
}
