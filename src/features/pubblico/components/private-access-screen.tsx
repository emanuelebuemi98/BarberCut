import { AccessForm } from './access-form'

export function PrivateAccessScreen() {
  return (
    <div className="stack">
      <header className="hero stack">
        <p className="eyebrow">Link privato</p>
        <h1>Apri la tua prenotazione</h1>
      </header>
      <AccessForm />
    </div>
  )
}
