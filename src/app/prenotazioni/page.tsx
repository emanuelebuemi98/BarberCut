import type { Metadata } from 'next'
import { ManageBooking, type ManageProps } from '@/features/pubblico/components/manage-booking'
import { publicMetadata } from '@/features/pubblico/lib/metadata'

export const metadata: Metadata = { ...publicMetadata, title: 'Prenotazione privata' }

export default function PrivateBookingPage(props: ManageProps) {
  return <ManageBooking mode="link" {...props} />
}
