'use server'

import { cookies } from 'next/headers'

export type Theme = 'light' | 'dark'

export async function saveTheme(theme: Theme) {
  if (theme !== 'light' && theme !== 'dark') return
  ;(await cookies()).set('bc_theme', theme, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 365,
  })
}
