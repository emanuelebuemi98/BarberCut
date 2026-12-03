import 'server-only'
import { cookies } from 'next/headers'
import { db } from './db'
import { digest, opaque, secret } from './secrets'

const browserCookie = 'bc_browser'
const linkCookie = 'bc_link'
const attributes = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' }
export type Access = { browser?: string; token?: string; barberId?: string }
export const browserKey = async () => (await cookies()).get(browserCookie)?.value
export const linkKey = async () => (await cookies()).get(linkCookie)?.value

export async function ensureBrowser() {
  const jar = await cookies()
  const previous = jar.get(browserCookie)?.value
  const key = opaque(previous) ? previous : secret()
  jar.set(browserCookie, key, { ...attributes, maxAge: 60 * 60 * 24 * 30 })
  return key
}

export function matchesGuest(record: { browserHash: string | null; tokenHash: string | null; expiresAt: Date | null }, access: Access, now: Date) {
  return !!record.expiresAt && record.expiresAt > now && ((opaque(access.browser) && record.browserHash === digest(access.browser)) || (opaque(access.token) && record.tokenHash === digest(access.token)))
}

export const accessExpiresAt = (end: Date) => new Date(end.getTime() + 24 * 60 * 60_000)

export async function rememberIssuedToken(token: string) {
  const jar = await cookies()
  jar.set(linkCookie, token, { ...attributes, maxAge: 3600 })
}

export async function adoptToken(token: string) {
  if (!opaque(token)) return false
  const now = new Date()
  const match = await db().appointment.findUnique({
    where: { tokenHash: digest(token) },
    select: { expiresAt: true, status: true, end: true },
  })
  if (!match?.expiresAt || match.expiresAt <= now || match.status !== 'CONFIRMED' || match.end <= now) return false
  ;(await cookies()).set(linkCookie, token, { ...attributes, maxAge: Math.min(3600, Math.ceil((match.expiresAt.getTime() - now.getTime()) / 1000)) })
  return true
}

export async function guestBooking(access: Access) {
  const now = new Date()
  const keys = [...(opaque(access.token) ? [{ tokenHash: digest(access.token) }] : []), ...(opaque(access.browser) ? [{ browserHash: digest(access.browser) }] : [])]
  if (!keys.length) return null
  const where = { expiresAt: { gt: now }, OR: keys }
  const select = { id: true, barberId: true, start: true, end: true, status: true, service: true, shampoo: true, price: true, barber: { select: { account: { select: { fullName: true } }, address: true } } } as const
  return db().appointment.findFirst({ where: { ...where, end: { gt: now }, status: 'CONFIRMED' }, select, orderBy: { start: 'asc' } })
}

export async function privateLinkToken(id: string, browser: string) {
  if (!opaque(browser)) return null
  const token = secret()
  const now = new Date()
  const result = await db().appointment.updateMany({ where: { id, browserHash: digest(browser), expiresAt: { gt: now }, status: 'CONFIRMED', end: { gt: now } }, data: { tokenHash: digest(token) } })
  return result.count ? token : null
}
