'use client'

import { useRef, useState, useSyncExternalStore } from 'react'

const subscribe = () => () => {}
const browserOrigin = () => window.location.origin
const serverOrigin = () => ''

export function CopyLink({ path }: { path: string }) {
  const origin = useSyncExternalStore(subscribe, browserOrigin, serverOrigin)
  const [message, setMessage] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const url = `${origin}${path}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`)
      setMessage('Link copiato.')
    } catch {
      input.current?.focus()
      input.current?.select()
      setMessage('Copia manualmente il link selezionato.')
    }
  }

  return (
    <div className="stack">
      <label>Link privato<input ref={input} value={url} readOnly spellCheck={false} autoComplete="off" /></label>
      <button type="button" className="button secondary" onClick={copy}>Copia link</button>
      <p className="muted" role="status">{message}</p>
    </div>
  )
}
