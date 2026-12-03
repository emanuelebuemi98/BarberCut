'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { book, cancel, move } from '@/server/appointments'
import { browserBooking, browserKey, ensureBrowser } from '@/server/guest'
import { DomainError } from '@/server/rules'
import type { EuroAmount } from '@/server/prices'
import { bookingDetailPath, isBookingId, managePath, type ActionState, type Service } from './lib/booking'

function field(form: FormData, name: string, maxLength: number) {
  const value = form.get(name)
  return typeof value === 'string' && value.length <= maxLength ? value.trim() : ''
}

function failure(error: unknown): ActionState {
  return { error: error instanceof DomainError ? error.message : 'Non è stato possibile completare la richiesta. Riprova tra poco.' }
}

async function bookingAccess(id: string) {
  const browser = await browserKey()
  if (!browser) throw new DomainError('Accesso non disponibile. Torna sul browser usato per prenotare.')
  const booking = await browserBooking(browser, id)
  if (!booking) throw new DomainError('Appuntamento non disponibile.')
  return { access: { browser }, barberId: booking.barberId }
}

function revalidateBooking(barberId: string, id: string) {
  const barber = encodeURIComponent(barberId)
  revalidatePath(`/prenota/${barber}`)
  revalidatePath('/agenda')
  revalidatePath(`/agenda/${encodeURIComponent(id)}`)
  revalidatePath('/rubrica')
  revalidatePath(`/amministrazione/barbieri/${barber}/agenda`)
  revalidatePath(`/amministrazione/barbieri/${barber}/rubrica`)
  revalidatePath(managePath)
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
  if (!start) return { error: 'Scegli un orario disponibile.' }
  if (!firstName || !lastName) return { error: 'Inserisci nome e cognome.' }

  let id: string
  try {
    const browser = await ensureBrowser()
    ;({ id } = await book({ barberId: selection.barberId, service: selection.service, shampoo: selection.shampoo,
      quote: selection.quote, start, firstName, lastName, browser, origin: 'ONLINE' }))
  } catch (error) {
    return failure(error)
  }
  revalidateBooking(selection.barberId, id)
  redirect(bookingDetailPath(id, 'confermata'))
}

export async function moveBooking(id: string, _previous: ActionState, form: FormData): Promise<ActionState> {
  void _previous
  const start = field(form, 'start', 40)
  if (!start) return { error: 'Scegli un nuovo orario.' }
  if (!isBookingId(id)) return { error: 'Appuntamento non disponibile.' }
  let barberId: string
  try {
    const booking = await bookingAccess(id)
    await move(id, start, booking.access)
    barberId = booking.barberId
  } catch (error) {
    return failure(error)
  }
  revalidateBooking(barberId, id)
  redirect(bookingDetailPath(id, 'spostata'))
}

export async function cancelBooking(id: string): Promise<ActionState> {
  if (!isBookingId(id)) return { error: 'Appuntamento non disponibile.' }
  let barberId: string
  try {
    const { access } = await bookingAccess(id)
    ;({ barberId } = await cancel(id, access))
  } catch (error) {
    return failure(error)
  }
  revalidateBooking(barberId, id)
  redirect(`${managePath}?esito=eliminata`)
}
