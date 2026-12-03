'use client'

import { startTransition, useActionState, type FormEvent, type ReactNode } from 'react'
import type { ActionState } from '../lib/booking'

export function ActionForm({ action, children, submit, secondary = false, canSubmit = true }: {
  action: (previous: ActionState, form: FormData) => Promise<ActionState>
  children?: ReactNode
  submit: string
  secondary?: boolean
  canSubmit?: boolean
}) {
  const [state, dispatch, pending] = useActionState(action, {})

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit || pending) return
    // Conserva i campi in caso di errore senza inserirli nell’URL o nella risposta.
    const form = new FormData(event.currentTarget)
    startTransition(() => dispatch(form))
  }

  return (
    <form action={dispatch} onSubmit={submitForm} className="stack" aria-busy={pending}>
      {children}
      {!pending && state.error && <p className="error" role="alert">{state.error}</p>}
      <button type="submit" className={secondary ? 'button secondary' : 'button'} disabled={pending || !canSubmit}>
        {pending ? 'Attendi…' : submit}
      </button>
    </form>
  )
}
