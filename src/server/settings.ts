import 'server-only'
import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { db } from './db'
import { listPriceSchema } from './prices'
import { databaseNow, lockBarber, lockPhone } from './appointments'
import { DomainError, localDate, onVacation, ROME, slotsOn } from './rules'
import { readSchedule, scheduleSchema } from './schedule'
import { appointmentFingerprint, scheduleConfirmation, verifyScheduleConfirmation } from './schedule-confirmation'

const price = listPriceSchema.nullable()
const profile = z.object({ fullName: z.string().trim().min(2).max(120), address: z.string().trim().max(160).optional(),
  priceHair: price, priceBeard: price, priceCombo: price, priceShampoo: price })
type ProfileInput = z.input<typeof profile>

export async function updateProfile(barberId: string, input: ProfileInput) {
  const result = profile.safeParse(input)
  if (!result.success) throw new DomainError('Controlla nominativo, indirizzo e prezzi (massimo 1.000 € a voce).')
  await db().$transaction(async tx => {
    await lockBarber(tx, barberId)
    const { fullName, address, ...prices } = result.data
    await tx.barber.update({ where: { id: barberId }, data: { ...prices, address: address || null, account: { update: { fullName } } } })
  })
}

const conflictDate = new Intl.DateTimeFormat('it-IT', { dateStyle: 'short', timeStyle: 'short', timeZone: ROME })

export async function updateSchedule(barberId: string, input: z.input<typeof scheduleSchema>, sessionToken: string, confirmation?: string) {
  const result = scheduleSchema.safeParse(input)
  if (!result.success) {
    const message = result.error.issues.find(issue => issue.path.length === 0)?.message
    throw new DomainError(message ?? 'Controlla giorni, orari e date delle assenze.')
  }
  const proposed = result.data
  const scope = { barberId, sessionToken }
  return db().$transaction(async tx => {
    await lockBarber(tx, barberId)
    const barber = await tx.barber.findUniqueOrThrow({ where: { id: barberId }, select: { dayOff: true, schedule: true } })
    const current = readSchedule(barber)
    const beforeLocks = await databaseNow(tx)
    const confirmedSet = confirmation ? verifyScheduleConfirmation(confirmation, scope, current, proposed, beforeLocks) : undefined
    const active = await tx.appointment.findMany({
      where: { barberId, status: 'CONFIRMED', end: { gt: beforeLocks } },
      select: { id: true, phone: true, start: true, end: true }, orderBy: { start: 'asc' },
    })
    const covered = active.map(appointment => ({ appointment, date: localDate(appointment.start) }))
    const newVacation = covered.filter(({ date }) => onVacation(date, proposed) && !onVacation(date, current))

    if (confirmation && newVacation.length) {
      const phones = new Set(newVacation.filter(({ appointment }) => appointment.start > beforeLocks).map(({ appointment }) => appointment.phone))
      // Le prenotazioni prendono prima il lock del barbiere, poi quello del numero.
      for (const phone of [...phones].sort()) await lockPhone(tx, phone)
    }
    const now = confirmation ? await databaseNow(tx) : beforeLocks
    if (confirmation) verifyScheduleConfirmation(confirmation, scope, current, proposed, now)
    const canceled = newVacation.filter(({ appointment }) => appointment.start > now).map(({ appointment }) => appointment)
    const ids = canceled.map(a => a.id)
    const toCancel = new Set(ids)
    const conflict = covered.find(({ appointment: a, date }) => a.end > now && !toCancel.has(a.id) &&
      !slotsOn(date, proposed).some(s => +s.start === +a.start && +s.end === +a.end))
    if (conflict) {
      throw new DomainError(`L’orario entra in conflitto con l’appuntamento del ${conflictDate.format(conflict.appointment.start)}. Spostalo o annullalo prima di salvare.`)
    }
    if (confirmedSet !== appointmentFingerprint(canceled)) {
      if (ids.length) return { confirmation: scheduleConfirmation(scope, current, proposed, canceled, now) }
      if (confirmation) throw new DomainError('Gli appuntamenti sono cambiati nel frattempo. Salva di nuovo prima di applicare le ferie.')
    }
    if (ids.length) {
      const count = await tx.$executeRaw`UPDATE appuntamenti SET stato = 'CANCELED'
        WHERE id_barbiere = ${barberId} AND id IN (${Prisma.join(ids)})
          AND stato = 'CONFIRMED' AND inizio > clock_timestamp()`
      if (count !== ids.length) throw new DomainError('Gli appuntamenti sono cambiati nel frattempo. Riprova prima di confermare.')
    }
    const { dayOff, ...schedule } = proposed
    await tx.barber.update({ where: { id: barberId }, data: { dayOff, schedule } })
    return { canceled: ids.length }
  }, { isolationLevel: 'ReadCommitted' })
}
