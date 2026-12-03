'use client'

import Link from 'next/link'
import { useSyncExternalStore } from 'react'
import { usePrivateLink } from '../actions'
import { ActionForm } from './action-form'

function subscribe(notify: () => void) {
  window.addEventListener('hashchange', notify)
  return () => window.removeEventListener('hashchange', notify)
}

function readHash() {
  return window.location.hash.slice(1)
}

export function AccessForm() {
  const token = useSyncExternalStore(subscribe, readHash, () => null)

  return (
    <section className="card stack" aria-label="Accesso all’appuntamento">
      {token === null ? <noscript><p>Per aprire il link privato, abilita JavaScript e ricarica la pagina.</p></noscript>
        : /^[A-Za-z0-9_-]{43}$/.test(token) ? (
          <ActionForm action={usePrivateLink} key={token} submit="Apri prenotazione">
            <input type="hidden" name="token" value={token} />
            <p>Usa il pulsante per vedere l’appuntamento. Aprirlo non lo modifica.</p>
          </ActionForm>
        ) : <p className="error" role="alert">Il link privato è incompleto o non valido. Verifica di averlo copiato per intero.</p>}
      <p><Link href="/gestisci" prefetch={false}>Cerca sul browser usato per prenotare</Link></p>
    </section>
  )
}
