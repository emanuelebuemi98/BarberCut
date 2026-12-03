import type { Metadata } from 'next'
import { ManageBooking, type ManageProps } from '@/features/pubblico/components/manage-booking'
import { publicMetadata } from '@/features/pubblico/lib/metadata'

export const metadata: Metadata = { ...publicMetadata, title: 'Le mie prenotazioni' }

export default function ManagePage(props: ManageProps) {
  return <ManageBooking {...props} />
}
