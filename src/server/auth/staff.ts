import 'server-only'
import { timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { z } from 'zod'
import { db } from '../db'
import { DomainError } from '../rules'
import { checkCode, digest, hashCode, opaque, secret } from '../secrets'

const cookieName = 'bc_staff'
const duration = 12 * 60 * 60
const nicknameSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9_-]{2,31}$/)
const registrationSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  nickname: nicknameSchema,
})
const barberCodeSchema = z.string().min(12).max(128).refine(code => code === code.trim() && !/[\r\n]/.test(code))
const invalidLogin = () => new DomainError('Credenziali non valide.')
const sameCode = (left: string, right: string) => timingSafeEqual(Buffer.from(digest(left), 'hex'), Buffer.from(digest(right), 'hex'))

async function newSession() {
  const jar = await cookies()
  const previous = jar.get(cookieName)?.value
  const token = secret()
  return {
    session: { tokenHash: digest(token), expiresAt: new Date(Date.now() + duration * 1000) },
    previousTokenHash: opaque(previous) ? digest(previous) : undefined,
    setCookie: () => jar.set(cookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: duration }),
  }
}

// Il segreto resta sul server e permette di firmare conferme legate alla singola sessione.
export async function staffSession() {
  const token = (await cookies()).get(cookieName)?.value
  if (!opaque(token)) return null
  const session = await db().staffSession.findUnique({ where: { tokenHash: digest(token) }, select: { expiresAt: true, account: { select: { id: true, role: true, barberId: true, fullName: true } } } })
  return session && session.expiresAt > new Date() ? { account: session.account, token } : null
}

export async function staff() {
  return (await staffSession())?.account ?? null
}

export async function signIn(data: { nickname: string; code: string }) {
  const nick = nicknameSchema.safeParse(data.nickname)
  if (!nick.success || data.code.length < 1 || data.code.length > 128) throw invalidLogin()
  const account = await db().staffAccount.findUnique({ where: { nickname: nick.data }, select: { id: true, codeHash: true, role: true, barberId: true } })
  if (!(await checkCode(data.code, account?.codeHash)) || !account || (account.role === 'BARBER' && !account.barberId)) throw invalidLogin()
  const { session, previousTokenHash, setCookie } = await newSession()
  await db().$transaction(async tx => {
    const [current] = await tx.$queryRaw<{ codeHash: string }[]>`SELECT password AS "codeHash" FROM utenti WHERE id = ${account.id} FOR UPDATE`
    if (!current || current.codeHash !== account.codeHash) throw invalidLogin()
    if (previousTokenHash) await tx.staffSession.deleteMany({ where: { tokenHash: previousTokenHash } })
    await tx.staffSession.deleteMany({ where: { accountId: account.id, expiresAt: { lte: new Date() } } })
    await tx.staffSession.create({ data: { accountId: account.id, ...session } })
  })
  setCookie()
  return account.role
}

export async function registerBarber(input: { fullName: string; nickname: string; inviteCode: string; code: string; confirmation: string }) {
  const invite = process.env.BARBER_INVITE_CODE?.trim()
  if (!invite || invite.length < 12) throw new DomainError('Iscrizione al momento non disponibile.')

  if (!sameCode(input.inviteCode, invite)) throw new DomainError('Codice di invito non valido.')

  const parsed = registrationSchema.safeParse(input)
  if (!parsed.success) throw new DomainError('Controlla il nome e usa un nickname di 3–32 caratteri: lettere, numeri, _ o -.')
  const { code, confirmation } = input
  if (!barberCodeSchema.safeParse(code).success) throw new DomainError('Usa una password di 12–128 caratteri, senza spazi iniziali o finali né a capo.')
  if (sameCode(code, invite)) throw new DomainError('La password deve essere diversa dal codice di invito.')
  if (code !== confirmation) throw new DomainError('Le password non coincidono.')

  const codeHash = await hashCode(code)
  const { session, previousTokenHash, setCookie } = await newSession()
  try {
    await db().$transaction(async tx => {
      await tx.barber.create({ data: { account: { create: {
        ...parsed.data, role: 'BARBER', codeHash, sessions: { create: session },
      } } } })
      if (previousTokenHash) await tx.staffSession.deleteMany({ where: { tokenHash: previousTokenHash } })
    })
  } catch (err) {
    if (typeof err === 'object' && err && 'code' in err && err.code === 'P2002') throw new DomainError('Questo nickname è già utilizzato.')
    throw err
  }
  setCookie()
}

export async function signOut() {
  const jar = await cookies()
  const token = jar.get(cookieName)?.value
  if (opaque(token)) await db().staffSession.deleteMany({ where: { tokenHash: digest(token) } })
  jar.delete(cookieName)
}

async function requireAdmin() {
  if ((await staff())?.role !== 'ADMIN') throw new DomainError('Operazione riservata all’amministrazione.')
}

export async function rotateBarberCode(barberId: string) {
  await requireAdmin()
  const code = secret()
  const codeHash = await hashCode(code)
  await db().$transaction(async tx => {
    const account = await tx.staffAccount.findUnique({ where: { barberId }, select: { id: true, role: true } })
    if (!account || account.role !== 'BARBER') throw new DomainError('Barbiere non trovato.')
    await tx.staffAccount.update({ where: { id: account.id }, data: { codeHash } })
    await tx.staffSession.deleteMany({ where: { accountId: account.id } })
  })
  return code
}
