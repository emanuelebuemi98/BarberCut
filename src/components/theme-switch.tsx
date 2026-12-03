'use client'

import { useTransition } from 'react'
import { saveTheme } from './theme'

export function ThemeSwitch() {
  const [pending, startTransition] = useTransition()

  function toggleTheme() {
    if (pending) return
    // Legge anche il tema predefinito del gestionale, quando non c’è ancora un cookie.
    const current = getComputedStyle(document.body).colorScheme
    startTransition(() => saveTheme(current === 'dark' ? 'light' : 'dark'))
  }

  return (
    <button type="button" className="unstyled theme-icon" aria-busy={pending} aria-disabled={pending} onClick={toggleTheme}>
      <span className="theme-to-dark">
        <span className="sr-only">Passa al tema scuro</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 13.1A9 9 0 0 1 10.9 3a9 9 0 1 0 10.1 10.1Z" />
        </svg>
      </span>
      <span className="theme-to-light">
        <span className="sr-only">Passa al tema chiaro</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4" />
        </svg>
      </span>
    </button>
  )
}
