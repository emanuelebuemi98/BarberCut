'use server'

import { redirect } from 'next/navigation'
import { book, cancel, move } from '@/server/appointments'
import { adoptToken, browserKey, ensureBrowser, linkKey, privateLinkToken, rememberIssuedToken } from '@/server/guest'
import { DomainError } from '@/server/rules'
import type { EuroAmount } from '@/server/prices'
import { managePath, type AccessMode, type ActionState, type Service } from './lib/booking'

function field(form: FormData, name: string, maxLength: number) {
  const value = form.get(name)
  return typeof value === 'string' && value.length <= maxLength ? value.trim() : ''
}

function failure(error: unknown): ActionState {
  return { error: error instanceof DomainError ? error.message : 'Non è stato possibile completare la richiesta. Riprova tra poco.' }
}

async function accessFor(mode: AccessMode) {
  const access = mode === 'browser' ? { browser: await browserKey() } : { token: await linkKey() }
  if (!access.browser && !access.token) throw new DomainError('Accesso non disponibile. Apri il link privato o torna dal browser usato per prenotare.')
  return access
}

export async function confirmBooking(
  selection: { barberId: string; service: Service; shampoo: boolean; quote: EuroAmount },
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  void _previous
  const start = field(form, 'start', 40)
  const firstName = field(form, 'firstName', 80)
  const lastName = field(form, 'lastName', 80)
  const phone = field(form, 'phone', 40)
  if (!start) return { error: 'Scegli un orario disponibile.' }
  if (!firstName || !lastName || !phone) return { error: 'Inserisci nome, cognome e numero di telefono.' }

  let token: string | undefined
  try {
    const browser = await ensureBrowser()
    ;({ token } = await book({ ...selection, start, firstName, lastName, phone, browser, origin: 'ONLINE' }))
  } catch (error) {
    return failure(error)
  }

  // La prenotazione è già salvata: se il link non si può mostrare, non chiedere un nuovo invio.
  let destination = '/gestisci?esito=confermata'
  if (token) {
    try {
      await rememberIssuedToken(token)
      destination = '/prenotazioni?esito=confermata'
    } catch {
      // L’accesso dal browser resta disponibile.
    }
  }
  redirect(destination)
}

export async function moveBooking(
  id: string, mode: AccessMode, _previous: ActionState, form: FormData,
): Promise<ActionState> {
  void _previous
  const start = field(form, 'start', 40)
  if (!start) return { error: 'Scegli un nuovo orario.' }
  try {
    await move(id, start, await accessFor(mode))
  } catch (error) {
    return failure(error)
  }
  redirect(`${managePath[mode]}?esito=spostata`)
}

export async function cancelBooking(id: string, mode: AccessMode): Promise<ActionState> {
  try {
    await cancel(id, await accessFor(mode))
  } catch (error) {
    return failure(error)
  }
  redirect(`${managePath[mode]}?esito=annullata`)
}

export async function renewPrivateLink(id: string): Promise<ActionState> {
  let token: string | null
  try {
    const browser = await browserKey()
    if (!browser) return { error: 'Torna dal browser usato per prenotare.' }
    token = await privateLinkToken(id, browser)
    if (!token) return { error: 'Non è possibile creare un nuovo link per questo appuntamento.' }
  } catch (error) {
    return failure(error)
  }

  try {
    await rememberIssuedToken(token)
  } catch {
    return { error: 'Il vecchio link è stato revocato, ma non è stato possibile mostrare quello nuovo. Puoi crearne un altro.' }
  }
  redirect('/prenotazioni?esito=link')
}

export async function usePrivateLink(_previous: ActionState, form: FormData): Promise<ActionState> {
  void _previous
  const token = field(form, 'token', 128)
  try {
    if (!token || !await adoptToken(token)) return { error: 'Questo link non è valido o è scaduto.' }
  } catch (error) {
    return failure(error)
  }
  redirect('/prenotazioni')
}
