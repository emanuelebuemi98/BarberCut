import 'server-only'
import { db } from './db'
import { lockBarber } from './appointments'
import { staff } from './auth/staff'
import { DomainError } from './rules'

export async function deleteBarber(barberId: string, confirmation: string) {
  if ((await staff())?.role !== 'ADMIN') throw new DomainError('Operazione riservata all’amministrazione.')
  if (!/^[\w-]{1,64}$/.test(barberId) || !/^[a-z0-9][a-z0-9_-]{2,31}$/.test(confirmation)) {
    throw new DomainError('Digita il nickname del barbiere per confermare l’eliminazione.')
  }

  await db().$transaction(async tx => {
    // Stesso lock delle scritture in agenda: nessuna prenotazione può inserirsi tra le due cancellazioni.
    await lockBarber(tx, barberId)
    const account = await tx.staffAccount.findUnique({ where: { barberId }, select: { role: true, nickname: true } })
    if (account?.role !== 'BARBER') throw new DomainError('Barbiere non trovato.')
    if (confirmation !== account.nickname) throw new DomainError('Il nickname non corrisponde. Nessun dato è stato eliminato.')

    await tx.appointment.deleteMany({ where: { barberId } })
    // Il profilo elimina in cascata l’account collegato e le sue sessioni.
    await tx.barber.delete({ where: { id: barberId } })
  })
}
