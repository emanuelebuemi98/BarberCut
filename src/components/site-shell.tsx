import Link from 'next/link'
import { staff } from '@/server/auth/staff'
import { ThemeSwitch } from './theme-switch'

function BrandMark() {
  return (
    <>
      <svg className="brand-mark" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="15" fill="var(--brand)" />
        <path d="M46 9h5M53 9h2" fill="none" stroke="var(--on-brand)" strokeWidth="2" strokeLinecap="round" />
        <g fill="none" stroke="var(--on-brand)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="18" cy="21" r="6" />
          <circle cx="18" cy="43" r="6" />
          <path d="m23 24 23 18c3 2 6 2 8 0L36 29M23 40l23-18c3-2 6-2 8 0l-17 13" />
        </g>
      </svg>
      <span className="brand-name">Barber<span className="brand-accent">Cut</span></span>
    </>
  )
}

export async function SiteShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await staff()
  const home = session?.role === 'ADMIN' ? '/amministrazione' : session?.role === 'BARBER' ? '/agenda' : '/'

  return (
    <>
      <a href="#contenuto" className="skip-link">Vai al contenuto</a>
      <header className="site-header">
        <div className="shell site-nav">
          <Link href={home} className="wordmark"><BrandMark /></Link>
          <nav aria-label="Navigazione principale">
            <Link href="/gestisci" className="button secondary">Le mie prenotazioni</Link>
          </nav>
          <ThemeSwitch />
        </div>
      </header>
      <main id="contenuto" className="shell site-main" tabIndex={-1}>{children}</main>
      <footer className="shell site-footer">
        <div className="footer-brand">
          <Link href={home} className="wordmark"><BrandMark /></Link>
          <p>App ideata e creata da <strong>Emanuele Buemi</strong>.</p>
          <small>© {new Date().getUTCFullYear()} Emanuele Buemi</small>
        </div>
        <nav className="row" aria-label="Area barbieri">
          <Link href="/login">Accedi come barbiere</Link>
          <Link href="/registrati">Registrati come barbiere</Link>
        </nav>
      </footer>
    </>
  )
}
