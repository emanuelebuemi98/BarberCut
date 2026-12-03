import type { ReactNode } from 'react'
import { publicMetadata } from '@/features/pubblico/lib/metadata'

// Next.js risolve i metadata del 404 dal layout, non dalla pagina.
export const metadata = publicMetadata

export default function BookingLayout({ children }: { children: ReactNode }) {
  return children
}
