import Link from 'next/link'
import { notFound } from 'next/navigation'
import { bookingCalendar } from '@/server/availability'
import { db } from '@/server/db'
import { euro, euroAmount } from '@/server/prices'
import { confirmBooking } from '../actions'
import { offeredServices } from '../lib/booking'
import { SlotCalendarForm } from './slot-select'

type Query = Record<string, string | string[] | undefined>

export type BookingProps = {
  params: Promise<{ barberId: string }>
  searchParams: Promise<Query>
}

export async function BookingScreen({ params, searchParams }: BookingProps) {
  const [{ barberId }, query] = await Promise.all([params, searchParams])
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(barberId)) notFound()
  const barber = await db().barber.findUnique({
    where: { id: barberId, account: { is: { role: 'BARBER' } } },
    select: { id: true, account: { select: { fullName: true } }, address: true, priceHair: true, priceBeard: true, priceCombo: true, priceShampoo: true },
  })
  if (!barber) notFound()
  const services = offeredServices(barber)
  const selectionRequested = query.servizio !== undefined || query.shampoo !== undefined
  const selected = services.find(({ service }) => service === query.servizio)
  const extra = query.shampoo === 'si' ? barber.priceShampoo : null
  const shampoo = extra !== null
  const extrasValid = query.shampoo === undefined || shampoo
  const editing = query.modifica === 'si'
  const booking = !editing && selected && extrasValid ? { ...selected, total: selected.price.plus(extra ?? 0) } : null
  const calendar = booking ? await bookingCalendar(barber.id) : null
  const path = `/prenota/${encodeURIComponent(barber.id)}`
  const editHref = `${path}?modifica=si${booking ? `&servizio=${booking.service}${booking.shampoo ? '&shampoo=si' : ''}` : ''}`

  return (
    <div className="stack">
      <p><Link href="/">Tutti i barbieri</Link></p>
      <header className="hero stack">
        <p className="eyebrow">Prenota con</p>
        <h1>{barber.account?.fullName ?? 'Barbiere'}</h1>
        {barber.address && <p className="muted">{barber.address}</p>}
      </header>
      {services.length === 0 ? <p className="notice">Questo barbiere non offre ancora servizi prenotabili online.</p> : booking ? (
        <>
          <section className="card stack" aria-labelledby="riepilogo">
            <div>
              <p className="eyebrow">Il tuo servizio</p>
              <h2 id="riepilogo">Riepilogo e prezzo</h2>
            </div>
            <dl>
              <div className="row"><dt>{booking.label}</dt><dd>{euro(booking.price)}</dd></div>
              {extra !== null && <div className="row"><dt>Shampoo</dt><dd>{euro(extra)}</dd></div>}
              <div className="row"><dt><strong>Totale</strong></dt><dd><strong>{euro(booking.total)}</strong></dd></div>
            </dl>
            <p className="muted">Paghi di persona. <Link href={editHref} prefetch={false}>Modifica il servizio</Link></p>
          </section>
          <section className="card stack" aria-labelledby="orario">
            <h2 id="orario">Orario e recapito</h2>
            <p className="muted">Orari italiani, da oggi ai prossimi 15 giorni compresi.</p>
            {calendar && (
              <SlotCalendarForm calendar={calendar} action={confirmBooking.bind(null, { barberId: barber.id, service: booking.service, shampoo, quote: euroAmount(booking.total) })} submit="Conferma prenotazione">
                <div className="grid">
                  <label>Nome<input name="firstName" autoComplete="given-name" required maxLength={80} /></label>
                  <label>Cognome<input name="lastName" autoComplete="family-name" required maxLength={80} /></label>
                </div>
                <label>Telefono<input name="phone" type="tel" autoComplete="tel" required maxLength={40} aria-describedby="telefono-aiuto" /></label>
                <p id="telefono-aiuto" className="muted">Puoi avere un solo appuntamento attivo per numero. Non ti invieremo email o SMS.</p>
              </SlotCalendarForm>
            )}
            {calendar && !calendar.hasFree && <Link href="/" className="button secondary">Scegli un altro barbiere</Link>}
          </section>
        </>
      ) : (
        <section className="card stack" aria-labelledby="servizio">
          <div>
            <p className="eyebrow">Passo 1 di 2</p>
            <h2 id="servizio">Scegli il servizio</h2>
          </div>
          {selectionRequested && (!selected || !extrasValid) && <p className="error" role="alert">Il servizio o l’aggiunta selezionati non sono disponibili. Scegli dal listino aggiornato.</p>}
          <form action={path} method="get" className="stack">
            <fieldset className="stack">
              <legend>Listino</legend>
              {services.map(({ service, label, price }) => (
                <label className="row" key={service}>
                  <input type="radio" name="servizio" value={service} required defaultChecked={services.length === 1 || selected?.service === service} />
                  <span>{label} · {euro(price)}</span>
                </label>
              ))}
            </fieldset>
            {barber.priceShampoo !== null && (
              <label className="row">
                <input type="checkbox" name="shampoo" value="si" defaultChecked={shampoo} />
                <span>Aggiungi shampoo · {euro(barber.priceShampoo)}</span>
              </label>
            )}
            <button type="submit">Vedi orari e totale</button>
          </form>
        </section>
      )}
    </div>
  )
}
