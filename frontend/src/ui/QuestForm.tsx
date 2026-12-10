import { useState, type FormEvent } from 'react'
import { CATEGORIES, CATEGORY_INFO, SIZE_XP, SIZES, type Category, type Size, type Visibility } from '@shared/game/engine'
import { latest, MEASUREMENT_INFO, MEASUREMENT_TYPES, type Measurement, type MeasurementType } from '@shared/game/measurements'
import { ON_TIME_BONUS, validateQuestInput, type QuestInput } from '@shared/game/quests'

type Props = {
  measurements: Measurement[]
  onSubmit: (input: QuestInput) => Promise<void>
  onCancel: () => void
}

function inDays(days: number) {
  const d = new Date(Date.now() + days * 86400000)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export function QuestForm({ measurements, onSubmit, onCancel }: Props) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<Category>('LEARNING')
  const [size, setSize] = useState<Size>('LARGE')
  const [targetDate, setTargetDate] = useState(() => inDays(30))
  const [visibility, setVisibility] = useState<Visibility>('PUBLIC')
  const [measurementType, setMeasurementType] = useState<MeasurementType | ''>('')
  const [startValue, setStartValue] = useState('')
  const [targetValue, setTargetValue] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  function pickMeasurement(t: MeasurementType | '') {
    setMeasurementType(t)
    if (t) {
      const last = latest(measurements, t)
      if (last) setStartValue(String(last.value))
      setCategory(MEASUREMENT_INFO[t].kind === 'lift' ? 'STRENGTH' : 'FITNESS')
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const r = validateQuestInput({ title, description, category, size, targetDate, visibility, measurementType, startValue, targetValue })
    if (!r.ok) return setErrors(r.errors)
    setErrors({})
    setBusy(true)
    try {
      await onSubmit(r.value)
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Could not create the quest.' })
    } finally {
      setBusy(false)
    }
  }

  const unit = measurementType ? MEASUREMENT_INFO[measurementType].unit : ''
  return (
    <form className="form" onSubmit={submit} noValidate>
      <label className="field">
        <span>Quest</span>
        <input autoFocus value={title} maxLength={120} placeholder="e.g. Pass the AWS Developer exam" onChange={(e) => setTitle(e.target.value)} />
        {errors.title && <em className="error">{errors.title}</em>}
      </label>

      <fieldset className="field">
        <legend>Category</legend>
        <div className="choice-grid">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" className={`choice${c === category ? ' selected' : ''}`} aria-pressed={c === category} onClick={() => setCategory(c)}>
              <span className="choice-icon">{CATEGORY_INFO[c].icon}</span>
              <span>{CATEGORY_INFO[c].label}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend>Reward size</legend>
        <div className="segmented">
          {SIZES.map((s) => (
            <button key={s} type="button" className={`seg${s === size ? ' selected' : ''}`} aria-pressed={s === size} onClick={() => setSize(s)}>
              <span>{s.toLowerCase()}</span>
              <small>{Math.round(SIZE_XP[s] * ON_TIME_BONUS)} XP on time</small>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="field-row">
        <label className="field">
          <span>Deadline</span>
          <input type="date" value={targetDate} min={inDays(0)} onChange={(e) => setTargetDate(e.target.value)} />
          {errors.targetDate && <em className="error">{errors.targetDate}</em>}
        </label>
        <fieldset className="field">
          <legend>Visibility</legend>
          <div className="segmented">
            {(['PUBLIC', 'SECRET'] as const).map((v) => (
              <button key={v} type="button" className={`seg${v === visibility ? ' selected' : ''}`} aria-pressed={v === visibility} onClick={() => setVisibility(v)}>
                {v === 'PUBLIC' ? '🌍 Public' : '🔒 Secret'}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <label className="field">
        <span>Track progress with</span>
        <select value={measurementType} onChange={(e) => pickMeasurement(e.target.value as MeasurementType | '')}>
          <option value="">Manual progress bar</option>
          {MEASUREMENT_TYPES.map((t) => (
            <option key={t} value={t}>
              {MEASUREMENT_INFO[t].icon} {MEASUREMENT_INFO[t].label}
            </option>
          ))}
        </select>
      </label>
      {measurementType && (
        <div className="field-row">
          <label className="field">
            <span>Now ({unit})</span>
            <input inputMode="decimal" value={startValue} onChange={(e) => setStartValue(e.target.value)} />
            {errors.startValue && <em className="error">{errors.startValue}</em>}
          </label>
          <label className="field">
            <span>Target ({unit})</span>
            <input inputMode="decimal" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} />
            {errors.targetValue && <em className="error">{errors.targetValue}</em>}
          </label>
        </div>
      )}

      <label className="field">
        <span>Notes (optional)</span>
        <textarea rows={2} value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} />
      </label>

      <small className="muted">Finish by the deadline for a {Math.round((ON_TIME_BONUS - 1) * 100)}% XP bonus.</small>
      {errors.form && <p className="error">{errors.form}</p>}

      <div className="form-actions">
        <button type="button" className="btn ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? 'Starting…' : 'Accept quest'}
        </button>
      </div>
    </form>
  )
}
