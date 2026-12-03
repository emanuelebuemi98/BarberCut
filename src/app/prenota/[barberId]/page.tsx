import type { Metadata } from 'next'
import { BookingScreen, type BookingProps } from '@/features/pubblico/components/booking-screen'
import { publicMetadata } from '@/features/pubblico/lib/metadata'

export const metadata: Metadata = { ...publicMetadata, title: 'Prenota' }

export default function BookingPage(props: BookingProps) {
  return <BookingScreen {...props} />
}
