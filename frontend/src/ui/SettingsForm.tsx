import { useState, type FormEvent } from 'react'
import { normalizeSettings, type Settings } from '@shared/game/settings'
import { HERO_MODELS } from '../scene/models'

type Props = {
  settings: Settings
  onSave: (s: Settings) => Promise<void>
  onCancel: () => void
}

export function SettingsForm({ settings, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<Settings>(settings)
  const [weight, setWeight] = useState(settings.targetWeightKg?.toString() ?? '')
  const [fat, setFat] = useState(settings.targetBodyFat?.toString() ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSave(normalizeSettings({ ...draft, targetWeightKg: weight, targetBodyFat: fat }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save settings.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <fieldset className="field">
        <legend>Your hero</legend>
        <div className="model-grid">
          {HERO_MODELS.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`model-card${draft.heroModel === m.id ? ' selected' : ''}`}
              aria-pressed={draft.heroModel === m.id}
              onClick={() => setDraft({ ...draft, heroModel: m.id })}
            >
              <img src={m.thumbnail} alt="" width={100} height={110} loading="lazy" />
              <strong>{m.name}</strong>
              <small>{m.description}</small>
            </button>
          ))}
        </div>
        <small className="muted">All models are free-licensed; gear and body growth fit each one automatically.</small>
      </fieldset>

      <fieldset className="field">
        <legend>Body goals</legend>
        <div className="field-row">
          <label className="field">
            <span>Target weight (kg)</span>
            <input type="number" inputMode="decimal" min={20} max={400} step={0.1} value={weight} onChange={(e) => setWeight(e.target.value)} />
          </label>
          <label className="field">
            <span>Target body fat (%)</span>
            <input type="number" inputMode="decimal" min={2} max={70} step={0.1} value={fat} onChange={(e) => setFat(e.target.value)} />
          </label>
        </div>
        <small className="muted">Weight and body-fat progress toward these targets slims the hero. Leave empty for a default goal.</small>
      </fieldset>

      <label className="toggle">
        <input type="checkbox" checked={draft.publicMeasurements} onChange={(e) => setDraft({ ...draft, publicMeasurements: e.target.checked })} />
        <span>
          <strong>Show my numbers publicly</strong>
          <small>Weight, body fat and lifts are visible to visitors. Off: they only see the hero's body change.</small>
        </span>
      </label>

      <label className="toggle">
        <input type="checkbox" checked={draft.fatigueEnabled} onChange={(e) => setDraft({ ...draft, fatigueEnabled: e.target.checked })} />
        <span>
          <strong>Stat fatigue</strong>
          <small>Stats you haven't trained in 30 days turn “rusty” and glow less.</small>
        </span>
      </label>

      {error && <p className="error">{error}</p>}
      <div className="form-actions">
        <button type="button" className="btn ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  )
}
