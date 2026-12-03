import 'server-only'
import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'

// Gli importi viaggiano nei form come stringhe in euro, non come oggetti Decimal.
export const euroAmountSchema = z.string().regex(/^(?:0|[1-9]\d{0,9})\.\d{2}$/)
export const listPriceSchema = z.string().regex(/^(?:(?:0|[1-9]\d{0,2})\.\d{2}|1000\.00)$/)
export type EuroAmount = z.infer<typeof euroAmountSchema>

export const euroAmount = (value: Prisma.Decimal): EuroAmount => value.toFixed(2)
export const euroInput = (value: Prisma.Decimal) => euroAmount(value).replace('.', ',')

export function parseListPrice(value: string): EuroAmount | null {
  if (!/^\d{1,4}(?:[,.]\d{1,2})?$/.test(value)) return null
  const amount = euroAmount(new Prisma.Decimal(value.replace(',', '.')))
  return listPriceSchema.safeParse(amount).success ? amount : null
}

const money = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' })
// La conversione a number è solo per la formattazione, non per somme o confronti.
export const euro = (value: Prisma.Decimal) => money.format(value.toNumber())
