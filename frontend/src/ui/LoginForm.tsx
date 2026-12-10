import { useState, type FormEvent } from 'react'
import type { OwnerAuth } from '../data/cloudBackend'

type Props = {
  auth: OwnerAuth
  onDone: () => void
  onCancel: () => void
}

export function LoginForm({ auth, onDone, onCancel }: Props) {
  const [step, setStep] = useState<'credentials' | 'new-password'>('credentials')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      if (step === 'credentials') {
        const result = await auth.signIn(email, password)
        if (result === 'NEW_PASSWORD_REQUIRED') {
          setStep('new-password')
          return
        }
      } else {
        await auth.confirmNewPassword(newPassword)
      }
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      {step === 'credentials' ? (
        <>
          <label className="field">
            <span>Email</span>
            <input type="email" autoComplete="username" autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        </>
      ) : (
        <label className="field">
          <span>First login: choose a new password</span>
          <input
            type="password"
            autoComplete="new-password"
            autoFocus
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <small className="muted">At least 8 characters with upper and lower case letters, a number and a symbol.</small>
        </label>
      )}
      {error && <p className="error">{error}</p>}
      <div className="form-actions">
        <button type="button" className="btn ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? 'Checking…' : step === 'credentials' ? 'Sign in' : 'Set password'}
        </button>
      </div>
    </form>
  )
}
