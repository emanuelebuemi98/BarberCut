import type { Prisma } from '@/generated/prisma/client'
import { SERVICE_LABELS } from '@/server/rules'

export type Service = 'HAIR' | 'BEARD' | 'COMBO'
export type ActionState = { error?: string }

type Prices = { priceHair: Prisma.Decimal | null; priceBeard: Prisma.Decimal | null; priceCombo: Prisma.Decimal | null }

export function offeredServices(prices: Prices) {
  const entries: [Service, Prisma.Decimal | null][] = [
    ['HAIR', prices.priceHair], ['BEARD', prices.priceBeard], ['COMBO', prices.priceCombo],
  ]
  return entries.flatMap(([service, price]) =>
    price === null ? [] : [{ service, price, label: SERVICE_LABELS[service] }],
  )
}

export const managePath = '/gestisci'

export function isBookingId(id: unknown): id is string {
  return typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id)
}

export function bookingDetailPath(id: string, outcome?: 'confermata' | 'spostata') {
  const query = new URLSearchParams({ id })
  if (outcome) query.set('esito', outcome)
  return `${managePath}?${query}`
}
