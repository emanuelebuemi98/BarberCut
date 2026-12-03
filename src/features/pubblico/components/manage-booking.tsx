import Link from 'next/link'
import { bookingCalendar, formatSlot } from '@/server/availability'
import { browserKey, guestBooking, linkKey } from '@/server/guest'
import { euro } from '@/server/prices'
import { SERVICE_LABELS } from '@/server/rules'
import { cancelBooking, moveBooking, renewPrivateLink } from '../actions'
import { privateUrl, type AccessMode } from '../lib/booking'
import { ActionForm } from './action-form'
import { CopyLink } from './copy-link'
import { SlotCalendarForm } from './slot-select'

type Query = Record<string, string | string[] | undefined>
export type ManageProps = { searchParams: Promise<Query> }

const flashes = {
  confermata: 'Prenotazione confermata. Non riceverai email o SMS.',
  spostata: 'Prenotazione spostata.',
  annullata: 'L’appuntamento selezionato è stato annullato.',
  link: 'Nuovo link creato. Il precedente non è più valido.',
} as const

export async function ManageBooking({ mode, searchParams }: ManageProps & { mode: AccessMode }) {
  const [{ esito }, key] = await Promise.all([searchParams, mode === 'browser' ? browserKey() : linkKey()])
  const outcome = esito === 'confermata' || esito === 'spostata' || esito === 'annullata' || esito === 'link' ? esito : undefined
  const booking = outcome === 'annullata' ? null : await guestBooking(mode === 'browser' ? { browser: key } : { token: key })

  if (!booking) {
    return (
      <div className="stack">
        <header className="hero stack">
          <p className="eyebrow">Area cliente</p>
          <h1>Gestisci prenotazione</h1>
          {outcome === 'annullata'
            ? <p role="status">{flashes.annullata}</p>
            : <p>{mode === 'browser' ? 'Non ci sono prenotazioni attive accessibili da questo browser.' : 'Non ci sono prenotazioni attive accessibili con questo link.'}</p>}
        </header>
        {outcome === 'annullata' ? <Link href="/" className="button">Torna a prenotare</Link> : (
        <section className="card stack" aria-label="Come ritrovare una prenotazione">
          <p>Per ritrovare un appuntamento, usa il browser dal quale hai prenotato o apri il link privato che hai salvato. Se non hai più accesso a nessuno dei due, rivolgiti al barbiere.</p>
          <div className="row">
            {mode === 'link' && <Link href="/gestisci" className="button secondary" prefetch={false}>Cerca su questo browser</Link>}
            <Link href="/" className="button">Torna alle prenotazioni</Link>
          </div>
        </section>
        )}
      </div>
    )
  }

  const changeable = booking.start > new Date()
  const status = changeable ? 'Confermato' : 'In corso'
  const calendar = changeable ? await bookingCalendar(booking.barberId, { id: booking.id, start: booking.start }) : null
  const revealLink = mode === 'link' && key && (outcome === 'confermata' || outcome === 'link')
  const flash = outcome ? flashes[outcome] : undefined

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
      {flash && <p className="notice" role="status">{flash}</p>}
      <section className="card stack" aria-labelledby="appuntamento">
        <div className="row">
          <h2 id="appuntamento">Appuntamento</h2>
          <span className="pill">{status}</span>
        </div>
        <dl>
          <div className="row"><dt>Orario</dt><dd><strong>{formatSlot(booking.start, booking.end)}</strong></dd></div>
          <div className="row"><dt>Servizio</dt><dd>{SERVICE_LABELS[booking.service] ?? 'Servizio prenotato'}</dd></div>
          {booking.shampoo && <div className="row"><dt>Aggiunta</dt><dd>Shampoo incluso</dd></div>}
          <div className="row"><dt>Prezzo concordato</dt><dd><strong>{euro(booking.price)}</strong></dd></div>
        </dl>
        {outcome === 'confermata' && <Link href={mode === 'link' ? '/prenotazioni' : '/gestisci'} className="button" prefetch={false}>Gestisci prenotazione</Link>}
      </section>
      {revealLink && (
        <section className="card stack" aria-labelledby="link-privato">
          <h2 id="link-privato">Salva il link privato</h2>
          <p>Copialo per ritrovare questa prenotazione su un altro dispositivo o dopo aver eliminato i cookie. Chi ha il link può gestire l’appuntamento: non condividerlo.</p>
          <CopyLink path={privateUrl(key)} />
        </section>
      )}
      {changeable ? (
        <>
          <section className="card stack" aria-labelledby="sposta">
            <h2 id="sposta">Sposta appuntamento</h2>
            <p className="muted">Puoi scegliere un nuovo orario con lo stesso barbiere. Il servizio e il prezzo non cambiano.</p>
            {calendar && <SlotCalendarForm calendar={calendar} action={moveBooking.bind(null, booking.id, mode)} submit="Conferma nuovo orario" secondary />}
          </section>
          <section className="card stack" aria-labelledby="annulla">
            <h2 id="annulla">Annulla appuntamento</h2>
            <details className="stack">
              <summary className="button secondary">Vuoi annullare questo appuntamento?</summary>
              <ActionForm action={cancelBooking.bind(null, booking.id, mode)} submit="Sì, annulla appuntamento" secondary>
                <p>Una volta annullato, il tuo orario tornerà disponibile per gli altri clienti.</p>
              </ActionForm>
            </details>
          </section>
        </>
      ) : <p className="notice">Questo appuntamento non può più essere spostato o annullato online.</p>}
      {mode === 'browser' && changeable && (
        <section className="card stack" aria-labelledby="genera-link">
          <h2 id="genera-link">Crea un nuovo link privato</h2>
          <ActionForm action={renewPrivateLink.bind(null, booking.id)} submit="Crea nuovo link" secondary>
            <p>Usalo per aprire la prenotazione da un altro dispositivo. Crearne uno nuovo rende inutilizzabile quello precedente.</p>
          </ActionForm>
        </section>
      )}
      <div className="row"><Link href="/" className="button secondary">Torna alla pagina Prenota</Link></div>
    </div>
  )
}
