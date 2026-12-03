import Link from 'next/link'
import { connection } from 'next/server'
import { db } from '@/server/db'
import { euro } from '@/server/prices'
import { offeredServices } from '../lib/booking'

export async function HomeScreen() {
  await connection()
  const barbers = await db().barber.findMany({
    where: { account: { is: { role: 'BARBER' } } },
    select: { id: true, account: { select: { fullName: true } }, address: true, priceHair: true, priceBeard: true, priceCombo: true, priceShampoo: true },
    orderBy: [{ account: { fullName: 'asc' } }, { id: 'asc' }],
  })

  return (
    <div className="booking-home stack">
      <header className="hero booking-hero">
        <div className="booking-hero-copy stack">
          <p className="eyebrow">Prenotazioni online</p>
          <h1>Prenota dal tuo barbiere</h1>
          <p>Scegli il servizio e un orario libero. La conferma è immediata, senza account. Paghi di persona.</p>
          <div className="row booking-hero-actions">
            <a href="#barbieri" className="button">Scegli il barbiere</a>
            <Link href="/gestisci" className="button secondary" prefetch={false}>Gestisci prenotazioni</Link>
          </div>
        </div>
      </header>
      <section className="stack" aria-labelledby="barbieri">
        <div className="section-heading">
          <p className="eyebrow">Barbieri e listini</p>
          <h2 id="barbieri" tabIndex={-1}>Scegli il barbiere</h2>
        </div>
        {barbers.length === 0 ? <p className="notice">Non ci sono ancora barbieri disponibili. Riprova più tardi.</p> : (
          <div className="grid barber-grid">
            {barbers.map(barber => {
              const name = barber.account?.fullName ?? 'Barbiere'
              const services = offeredServices(barber)
              return (
                <article className="card barber-card" key={barber.id}>
                  <header className="section-heading">
                    <h3>{name}</h3>
                    {barber.address && <p className="muted">{barber.address}</p>}
                  </header>
                  {services.length > 0 ? (
                    <>
                      <dl className="price-list">
                        {services.map(({ service, label, price }) => (
                          <div key={service}><dt>{label}</dt><dd><strong>{euro(price)}</strong></dd></div>
                        ))}
                        {barber.priceShampoo !== null && (
                          <div><dt>Shampoo</dt><dd><strong>{euro(barber.priceShampoo)}</strong></dd></div>
                        )}
                      </dl>
                      <Link href={`/prenota/${encodeURIComponent(barber.id)}`} className="button barber-book" prefetch={false} aria-label={`Prenota appuntamento con il barbiere: ${name}`}>Scegli e prenota</Link>
                    </>
                  ) : <p className="muted">Questo barbiere non offre ancora servizi prenotabili online.</p>}
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
