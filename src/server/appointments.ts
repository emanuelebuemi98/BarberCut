import 'server-only'
import { z } from 'zod'
import type { Prisma } from '@/generated/prisma/client'
import { db } from './db'
import { euroAmountSchema, type EuroAmount } from './prices'
import { readSchedule } from './schedule'
import { matchesGuest, type Access } from './guest'
import { DomainError, isOnlineDate, localDate, slotsOn } from './rules'
import { digest, opaque } from './secrets'

export async function lockBarber(tx: Prisma.TransactionClient, id: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM indicazioni_barbieri WHERE id = ${id} FOR UPDATE`
  if (!rows.length) throw new DomainError('Barbiere non disponibile.')
}
export async function databaseNow(tx: Prisma.TransactionClient) {
  const [{ now }] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`
  return now
}
async function slotFor(tx: Prisma.TransactionClient, barberId: string, start: Date, now: Date, online: boolean, excludeId?: string) {
  const date = localDate(start)
  if (start <= now || (online && !isOnlineDate(date, now))) throw new DomainError('Scegli un orario futuro nella finestra di prenotazione.')
  const barber = await tx.barber.findUnique({ where: { id: barberId, account: { is: { role: 'BARBER' } } } })
  if (!barber) throw new DomainError('Barbiere non disponibile.')
  const slot = slotsOn(date, readSchedule(barber)).find(s => s.start.getTime() === start.getTime())
  if (!slot || await tx.appointment.findFirst({ where: { barberId, status: 'CONFIRMED', id: excludeId ? { not: excludeId } : undefined,
    start: { lt: slot.end }, end: { gt: slot.start } }, select: { id: true } })) throw new DomainError('Questo orario non è più disponibile. Scegline un altro.')
  return { slot, barber }
}

const booking = z.object({ barberId: z.string().min(1).max(64), start: z.iso.datetime({ offset: true }), firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80), service: z.enum(['HAIR', 'BEARD', 'COMBO']), shampoo: z.boolean(), quote: euroAmountSchema, origin: z.enum(['ONLINE', 'MANUAL']).default('ONLINE'), browser: z.string().optional() })

type BookingInput = { barberId: string; start: string; firstName: string; lastName: string; service: string; shampoo: boolean; quote: EuroAmount; origin?: 'ONLINE' | 'MANUAL'; browser?: string }

export async function book(input: BookingInput): Promise<{ id: string }> {
  const parsed = booking.safeParse(input)
  if (!parsed.success) throw new DomainError('Controlla servizio, orario e dati del cliente.')
  const data = parsed.data
  const online = data.origin === 'ONLINE'
  const browser = data.browser
  if (online && !opaque(browser)) throw new DomainError('Non è stato possibile iniziare la prenotazione. Riprova.')
  return db().$transaction(async tx => {
    await lockBarber(tx, data.barberId)
    const now = await databaseNow(tx)
    const { slot, barber } = await slotFor(tx, data.barberId, new Date(data.start), now, online)
    const base = { HAIR: barber.priceHair, BEARD: barber.priceBeard, COMBO: barber.priceCombo }[data.service]
    const extra = data.shampoo ? barber.priceShampoo : 0
    if (base === null || extra === null) throw new DomainError('Il servizio scelto non è più disponibile.')
    const price = base.plus(extra)
    if (!price.equals(data.quote)) throw new DomainError('Il prezzo è cambiato. Controlla il listino prima di confermare.')
    const { id } = await tx.appointment.create({ data: { barberId: data.barberId, firstName: data.firstName, lastName: data.lastName, ...slot, service: data.service,
      shampoo: data.shampoo, price, origin: data.origin, browserHash: online && browser ? digest(browser) : null }, select: { id: true } })
    return { id }
  }, { isolationLevel: 'ReadCommitted' })
}

async function changeAppointment<T>(id: string, access: Access, change: (tx: Prisma.TransactionClient, appointment: NonNullable<Awaited<ReturnType<typeof getForChange>>>, now: Date) => Promise<T>) {
  return db().$transaction(async tx => {
    const key = await tx.appointment.findUnique({ where: { id }, select: { barberId: true } })
    if (!key || (access.barberId && key.barberId !== access.barberId)) throw new DomainError('Appuntamento non disponibile.')
    await lockBarber(tx, key.barberId)
    const appointment = await getForChange(tx, id)
    if (!appointment) throw new DomainError('Appuntamento non disponibile.')
    const now = await databaseNow(tx)
    if (access.barberId !== appointment.barberId && !matchesGuest(appointment, access)) throw new DomainError('Non puoi gestire questo appuntamento.')
    return change(tx, appointment, now)
  }, { isolationLevel: 'ReadCommitted' })
}
const getForChange = (tx: Prisma.TransactionClient, id: string) => tx.appointment.findUnique({ where: { id } })

export async function cancel(id: string, access: Access) {
  return changeAppointment(id, access, async (tx, a, now) => {
    if (a.status !== 'CONFIRMED' || (access.barberId ? a.end <= now : a.start <= now)) throw new DomainError('Non puoi più eliminare questo appuntamento.')
    await tx.appointment.delete({ where: { id } })
    return { barberId: a.barberId, start: a.start }
  })
}

export async function move(id: string, start: string, access: Access) {
  if (!z.iso.datetime({ offset: true }).safeParse(start).success) throw new DomainError('Scegli un nuovo slot valido.')
  return changeAppointment(id, access, async (tx, a, now) => {
    if (a.status !== 'CONFIRMED' || a.start <= now) throw new DomainError('Non puoi più spostare questo appuntamento.')
    const { slot } = await slotFor(tx, a.barberId, new Date(start), now, !access.barberId, id)
    await tx.appointment.update({ where: { id }, data: slot })
  })
}

export async function mark(id: string, barberId: string, status: 'COMPLETED' | 'NO_SHOW') {
  if (status !== 'COMPLETED' && status !== 'NO_SHOW') throw new DomainError('Stato non valido.')
  await changeAppointment(id, { barberId }, async (tx, a, now) => {
    if (a.status !== 'CONFIRMED' || a.end > now) throw new DomainError('Puoi aggiornare lo stato dopo la fine prevista.')
    await tx.appointment.update({ where: { id }, data: { status } })
  })
}
