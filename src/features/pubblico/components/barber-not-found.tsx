import Link from 'next/link'

export function BarberNotFound() {
  return (
    <div className="hero stack">
      <p className="eyebrow">Prenota</p>
      <h1>Barbiere non trovato</h1>
      <p>Questo profilo non è disponibile. Puoi tornare all’elenco e scegliere un altro barbiere.</p>
      <Link href="/" className="button">Tutti i barbieri</Link>
    </div>
  )
}
