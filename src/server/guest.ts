import 'server-only'
import { cookies } from 'next/headers'
import { db } from './db'
import { digest, opaque, secret } from './secrets'

const browserCookie = 'bc_browser'
const attributes = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' }
export type Access = { browser?: string; barberId?: string }

export async function browserKey() {
  const key = (await cookies()).get(browserCookie)?.value
  return opaque(key) ? key : undefined
}

export async function ensureBrowser() {
  const jar = await cookies()
  const previous = jar.get(browserCookie)?.value
  const key = opaque(previous) ? previous : secret()
  jar.set(browserCookie, key, { ...attributes, maxAge: 60 * 60 * 24 * 30 })
  return key
}

export function matchesGuest(record: { origin: string; browserHash: string | null }, access: Access) {
  return record.origin === 'ONLINE' && opaque(access.browser) && record.browserHash === digest(access.browser)
}

const activeOnline = () => ({ origin: 'ONLINE', status: 'CONFIRMED', end: { gt: new Date() } } as const)
const guestSelect = { id: true, barberId: true, start: true, end: true, service: true, shampoo: true, price: true, barber: { select: { account: { select: { fullName: true } }, address: true } } } as const

export async function browserBookings(browser?: string) {
  if (!opaque(browser)) return []
  return db().appointment.findMany({
    where: { browserHash: digest(browser), ...activeOnline() },
    select: guestSelect,
    orderBy: [{ start: 'asc' }, { id: 'asc' }],
  })
}

export async function browserBooking(browser: string | undefined, id: string) {
  if (!opaque(browser)) return null
  return db().appointment.findUnique({
    where: { id, browserHash: digest(browser), ...activeOnline() },
    select: guestSelect,
  })
}
