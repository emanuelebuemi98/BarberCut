import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { SiteShell } from '@/components/site-shell'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'BarberCut', template: '%s · BarberCut' },
  description: 'Scegli il tuo barbiere e prenota un orario libero, senza account.',
  referrer: 'no-referrer',
  icons: { icon: { url: '/barbercut.svg', type: 'image/svg+xml' } },
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const saved = (await cookies()).get('bc_theme')?.value
  const theme = saved === 'light' || saved === 'dark' ? saved : undefined
  return (
    <html lang="it" data-theme={theme}>
      <body><SiteShell>{children}</SiteShell></body>
    </html>
  )
}
