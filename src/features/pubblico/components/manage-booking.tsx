import Link from 'next/link'
import { bookingCalendar, formatSlot } from '@/server/availability'
import { browserBooking, browserBookings, browserKey } from '@/server/guest'
import { euro } from '@/server/prices'
import { SERVICE_LABELS } from '@/server/rules'
import { cancelBooking, moveBooking } from '../actions'
import { bookingDetailPath, isBookingId, managePath } from '../lib/booking'
import { ActionForm } from './action-form'
import { SlotCalendarForm } from './slot-select'

type Query = Record<string, string | string[] | undefined>
export type ManageProps = { searchParams: Promise<Query> }

const flashes = {
  confermata: 'Prenotazione confermata. Non riceverai email o SMS.',
  spostata: 'Prenotazione spostata.',
  eliminata: 'L’appuntamento è stato eliminato.',
} as const

function BookingHelp() {
  return <p>Per ritrovare un appuntamento, torna sul browser da cui hai prenotato. Se non hai più accesso o hai eliminato i cookie, rivolgiti al barbiere.</p>
}

async function BrowserBookingList({ browser, deleted }: { browser?: string; deleted: boolean }) {
  const bookings = await browserBookings(browser)
  const now = new Date()

  return (
    <div className="stack">
      <header className="hero stack">
        <p className="eyebrow">Area cliente</p>
        <h1>Le mie prenotazioni</h1>
        <p>Qui trovi gli appuntamenti attivi prenotati da questo browser.</p>
      </header>
      {deleted && <p className="notice" role="status">{flashes.eliminata}</p>}
      {bookings.length === 0 ? (
        <section className="card stack" aria-label="Come ritrovare una prenotazione">
          <p>Non ci sono prenotazioni attive accessibili da questo browser.</p>
          {!deleted && <BookingHelp />}
        </section>
      ) : (
        <ol className="stack" role="list" aria-label="Appuntamenti attivi">
          {bookings.map(booking => {
            const barber = booking.barber.account?.fullName ?? 'Barbiere'
            const time = formatSlot(booking.start, booking.end)
            return (
              <li className="card stack" key={booking.id}>
                <div className="row">
                  <h2>{barber}</h2>
                  <span className="pill">{booking.start > now ? 'Confermato' : 'In corso'}</span>
                </div>
                <p><time dateTime={booking.start.toISOString()}>{time}</time> · {SERVICE_LABELS[booking.service] ?? 'Servizio prenotato'}</p>
                <div className="row">
                  <Link href={bookingDetailPath(booking.id)} className="button secondary" prefetch={false} aria-label={`Gestisci appuntamento con ${barber}, ${time}`}>
                    Gestisci appuntamento
                  </Link>
                </div>
              </li>
            )
          })}
        </ol>
      )}
      <div className="row"><Link href="/" className="button">Prenota un appuntamento</Link></div>
    </div>
  )
}

function BookingUnavailable() {
  return (
    <div className="stack">
      <header className="hero stack">
        <p className="eyebrow">Area cliente</p>
        <h1>Appuntamento non disponibile</h1>
        <p>Non puoi aprire questo appuntamento da questo browser.</p>
      </header>
      <section className="card stack" aria-label="Come ritrovare una prenotazione">
        <BookingHelp />
        <div className="row">
          <Link href={managePath} className="button secondary" prefetch={false}>Torna alle mie prenotazioni</Link>
          <Link href="/" className="button">Torna a prenotare</Link>
        </div>
      </section>
    </div>
  )
}

export async function ManageBooking({ searchParams }: ManageProps) {
  const [{ id, esito }, browser] = await Promise.all([searchParams, browserKey()])
  if (id === undefined) return <BrowserBookingList browser={browser} deleted={esito === 'eliminata'} />
  if (!isBookingId(id)) return <BookingUnavailable />

  const booking = await browserBooking(browser, id)
  if (!booking) return <BookingUnavailable />

  const outcome = esito === 'confermata' || esito === 'spostata' ? esito : undefined
  const changeable = booking.start > new Date()
  const calendar = changeable ? await bookingCalendar(booking.barberId, { id: booking.id, start: booking.start }) : null

  return (
    <div className="stack">
      <header className="hero stack">
        <p className="eyebrow">Area cliente</p>
        <h1>{outcome === 'confermata' ? 'Prenotazione confermata' : 'Gestisci prenotazione'}</h1>
        <div>
          <h2>{booking.barber.account?.fullName ?? 'Barbiere'}</h2>
          {booking.barber.address && <p className="muted">{booking.barber.address}</p>}
        </div>
      </header>
      {outcome && <p className="notice" role="status">{flashes[outcome]}</p>}
      <section className="card stack" aria-labelledby="appuntamento">
        <div className="row">
          <h2 id="appuntamento">Appuntamento</h2>
          <span className="pill">{changeable ? 'Confermato' : 'In corso'}</span>
        </div>
        <dl>
          <div className="row"><dt>Orario</dt><dd><strong>{formatSlot(booking.start, booking.end)}</strong></dd></div>
          <div className="row"><dt>Servizio</dt><dd>{SERVICE_LABELS[booking.service] ?? 'Servizio prenotato'}</dd></div>
          {booking.shampoo && <div className="row"><dt>Aggiunta</dt><dd>Shampoo incluso</dd></div>}
          <div className="row"><dt>Prezzo concordato</dt><dd><strong>{euro(booking.price)}</strong></dd></div>
        </dl>
      </section>
      {calendar ? (
        <>
          <section className="card stack" aria-labelledby="sposta">
            <h2 id="sposta">Sposta appuntamento</h2>
            <p className="muted">Puoi scegliere un nuovo orario con lo stesso barbiere. Il servizio e il prezzo non cambiano.</p>
            <SlotCalendarForm key={`${booking.id}:${booking.start.toISOString()}`} calendar={calendar} action={moveBooking.bind(null, booking.id)} submit="Conferma nuovo orario" secondary />
          </section>
          <section className="card stack" aria-labelledby="elimina">
            <h2 id="elimina">Elimina appuntamento</h2>
            <details className="stack">
              <summary className="button secondary">Vuoi eliminare questo appuntamento?</summary>
              <ActionForm key={booking.id} action={cancelBooking.bind(null, booking.id)} submit="Sì, elimina appuntamento" secondary>
                <p>L’eliminazione è definitiva e libera l’orario se è ancora prenotabile.</p>
              </ActionForm>
            </details>
          </section>
        </>
      ) : <p className="notice">Questo appuntamento è già iniziato: non puoi più spostarlo o eliminarlo online.</p>}
      <div className="row">
        <Link href={managePath} className="button secondary" prefetch={false}>Torna alle mie prenotazioni</Link>
        <Link href="/" className="button secondary">Torna alla pagina Prenota</Link>
      </div>
    </div>
  )
}
