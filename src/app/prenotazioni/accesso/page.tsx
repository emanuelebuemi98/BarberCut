import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { managePath } from '@/features/pubblico/lib/booking'
import { publicMetadata } from '@/features/pubblico/lib/metadata'

export const metadata: Metadata = publicMetadata

export default function LegacyBookingAccessPage() {
  // Il frammento vuoto evita di ereditare il frammento del vecchio URL.
  redirect(`${managePath}#`)
}
