import type { Prisma } from '@/generated/prisma/client'
import { SERVICE_LABELS } from '@/server/rules'

export type Service = 'HAIR' | 'BEARD' | 'COMBO'
export type AccessMode = 'browser' | 'link'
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

export const managePath = { browser: '/gestisci', link: '/prenotazioni' } as const

export function privateUrl(token: string) {
  return `/prenotazioni/accesso#${encodeURIComponent(token)}`
}
