import type { Metadata } from 'next'
import { PrivateAccessScreen } from '@/features/pubblico/components/private-access-screen'
import { publicMetadata } from '@/features/pubblico/lib/metadata'

export const metadata: Metadata = { ...publicMetadata, title: 'Apri prenotazione privata' }

export default function PrivateAccessPage() {
  return <PrivateAccessScreen />
}
