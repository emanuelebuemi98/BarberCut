import 'server-only'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@/generated/prisma/client'

const globalDb = globalThis as typeof globalThis & { barberCutDb?: PrismaClient }
let client: PrismaClient | undefined

export function db(): PrismaClient {
  if (client) return client
  if (process.env.NODE_ENV !== 'production' && globalDb.barberCutDb) return globalDb.barberCutDb
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('Imposta DATABASE_URL prima di avviare BarberCut.')
  client = new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 5, connectionTimeoutMillis: 5000 }) })
  if (process.env.NODE_ENV !== 'production') globalDb.barberCutDb = client
  return client
}
