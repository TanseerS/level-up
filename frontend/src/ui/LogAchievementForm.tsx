import { useState, type FormEvent } from 'react'
import { CATEGORIES, CATEGORY_INFO, SIZE_XP, SIZES, scoreAchievement, STATS, type Category, type Size, type Visibility } from '@shared/game/engine'
import { LIMITS, validateAchievementInput, type AchievementInput } from '@shared/game/validation'

function today() {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

type Props = {
  onSubmit: (input: AchievementInput) => Promise<void>
  onCancel: () => void
}

export function LogAchievementForm({ onSubmit, onCancel }: Props) {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<Category>('LEARNING')
  const [size, setSize] = useState<Size>(CATEGORY_INFO.LEARNING.defaultSize)
  const [sizeTouched, setSizeTouched] = useState(false)
  const [date, setDate] = useState(today)
  const [description, setDescription] = useState('')
  const [proofUrl, setProofUrl] = useState('')
  const [visibility, setVisibility] = useState<Visibility>('PUBLIC')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  const preview = scoreAchievement(category, size)

  function clearError(field: string) {
    if (!errors[field]) return
    setErrors((prev) => {
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  function pickCategory(c: Category) {
    setCategory(c)
    if (!sizeTouched) setSize(CATEGORY_INFO[c].defaultSize)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const result = validateAchievementInput({ title, category, size, date, description, proofUrl, visibility })
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setSubmitting(true)
    try {
      await onSubmit(result.value)
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Something went wrong.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <label className="field">
        <span>What did you achieve?</span>
        <input
          autoFocus
          value={title}
          maxLength={LIMITS.title}
          placeholder="e.g. Passed AWS Solutions Architect"
          onChange={(e) => {
            setTitle(e.target.value)
            clearError('title')
          }}
        />
        {errors.title && <em className="error">{errors.title}</em>}
      </label>

      <fieldset className="field">
        <legend>Category</legend>
        <div className="choice-grid">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              className={`choice${c === category ? ' selected' : ''}`}
              aria-pressed={c === category}
              onClick={() => pickCategory(c)}
              title={CATEGORY_INFO[c].hint}
            >
              <span className="choice-icon">{CATEGORY_INFO[c].icon}</span>
              <span>{CATEGORY_INFO[c].label}</span>
            </button>
          ))}
        </div>
        <small className="muted">{CATEGORY_INFO[category].hint}</small>
      </fieldset>

      <fieldset className="field">
        <legend>How big was it?</legend>
        <div className="segmented">
          {SIZES.map((s) => (
            <button
              key={s}
              type="button"
              className={`seg${s === size ? ' selected' : ''}`}
              aria-pressed={s === size}
              onClick={() => {
                setSize(s)
                setSizeTouched(true)
              }}
            >
              <span>{s.toLowerCase()}</span>
              <small>{SIZE_XP[s]} XP</small>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="field-row">
        <label className="field">
          <span>Date</span>
          <input type="date" value={date} max={today()} onChange={(e) => {
              setDate(e.target.value)
              clearError('date')
            }} />
          {errors.date && <em className="error">{errors.date}</em>}
        </label>
        <fieldset className="field">
          <legend>Visibility</legend>
          <div className="segmented">
            {(['PUBLIC', 'SECRET'] as const).map((v) => (
              <button
                key={v}
                type="button"
                className={`seg${v === visibility ? ' selected' : ''}`}
                aria-pressed={v === visibility}
                onClick={() => setVisibility(v)}
              >
                {v === 'PUBLIC' ? '🌍 Public' : '🔒 Secret'}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
      {visibility === 'SECRET' && (
        <small className="muted">Visitors see “Secret quest” and the XP, but not the title, notes or proof.</small>
      )}

      <label className="field">
        <span>Notes (optional)</span>
        <textarea
          rows={3}
          value={description}
          maxLength={LIMITS.description}
          onChange={(e) => {
            setDescription(e.target.value)
            clearError('description')
          }}
        />
        {errors.description && <em className="error">{errors.description}</em>}
      </label>

      <label className="field">
        <span>Proof link (optional)</span>
        <input
          type="url"
          value={proofUrl}
          placeholder="https://www.credly.com/badges/…"
          onChange={(e) => {
            setProofUrl(e.target.value)
            clearError('proofUrl')
          }}
        />
        {errors.proofUrl && <em className="error">{errors.proofUrl}</em>}
      </label>

      <div className="reward-preview">
        <strong>+{preview.xp} XP</strong>
        {STATS.filter((s) => preview.statXp[s] > 0).map((s) => (
          <span key={s} className="chip">
            {s} +{preview.statXp[s]}
          </span>
        ))}
      </div>

      {errors.form && <p className="error">{errors.form}</p>}

      <div className="form-actions">
        <button type="button" className="btn ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={submitting}>
          {submitting ? 'Recording…' : 'Claim XP'}
        </button>
      </div>
    </form>
  )
}
