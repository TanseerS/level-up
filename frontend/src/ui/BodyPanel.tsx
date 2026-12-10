import { useState, type FormEvent } from 'react'
import {
  best,
  MEASUREMENT_INFO,
  MEASUREMENT_TYPES,
  series,
  validateMeasurementInput,
  type Measurement,
  type MeasurementInput,
  type MeasurementType,
} from '@shared/game/measurements'
import { localToday } from '../data/types'
import { Sparkline } from './Sparkline'

type Props = {
  measurements: Measurement[]
  canEdit: boolean
  /** Visitors only see numbers when the owner made them public. */
  hidden: boolean
  growth: { lean: number; muscle: number }
  onAdd: (input: MeasurementInput) => Promise<void>
  onDelete: (m: Measurement) => void
}

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1))
const shortDate = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })

function AddMeasurement({ onAdd }: { onAdd: Props['onAdd'] }) {
  const [type, setType] = useState<MeasurementType>('WEIGHT')
  const [value, setValue] = useState('')
  const [date, setDate] = useState(localToday)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const r = validateMeasurementInput({ type, value, date })
    if (!r.ok) return setErrors(r.errors)
    setErrors({})
    setBusy(true)
    try {
      await onAdd(r.value)
      setValue('')
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Could not save.' })
    } finally {
      setBusy(false)
    }
  }

  const info = MEASUREMENT_INFO[type]
  return (
    <form className="card measure-form" onSubmit={submit} noValidate>
      <h2 className="section-title">Log a measurement</h2>
      <div className="measure-row">
        <select value={type} aria-label="Measurement" onChange={(e) => setType(e.target.value as MeasurementType)}>
          {MEASUREMENT_TYPES.map((t) => (
            <option key={t} value={t}>
              {MEASUREMENT_INFO[t].icon} {MEASUREMENT_INFO[t].label}
            </option>
          ))}
        </select>
        <label className="unit-input">
          <input
            inputMode="decimal"
            aria-label={`Value in ${info.unit}`}
            placeholder="0"
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setErrors({})
            }}
          />
          <span>{info.unit}</span>
        </label>
        <input type="date" aria-label="Date" value={date} max={localToday()} onChange={(e) => setDate(e.target.value)} />
        <button type="submit" className="btn primary" disabled={busy}>
          Save
        </button>
      </div>
      {(errors.value || errors.date || errors.form) && <em className="error">{errors.value ?? errors.date ?? errors.form}</em>}
    </form>
  )
}

/** Body stats: weigh-ins and lifts that drive the hero's physique. */
export function BodyPanel({ measurements, canEdit, hidden, growth, onAdd, onDelete }: Props) {
  const tracked = MEASUREMENT_TYPES.filter((t) => series(measurements, t).length > 0)
  const recent = [...measurements].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 12)

  return (
    <>
      <div className="card">
        <h2 className="section-title">Physique</h2>
        <div className="physique">
          <div>
            <span className="muted">Muscle</span>
            <div className="bar thin">
              <div className="bar-fill stat-fill-str" style={{ width: `${growth.muscle * 100}%` }} />
            </div>
          </div>
          <div>
            <span className="muted">Lean</span>
            <div className="bar thin">
              <div className="bar-fill stat-fill-vit" style={{ width: `${growth.lean * 100}%` }} />
            </div>
          </div>
        </div>
        <small className="muted">Real measurements count for 60% of the hero's build once there are two of a kind.</small>
      </div>

      {canEdit && <AddMeasurement onAdd={onAdd} />}

      {hidden && !canEdit ? (
        <p className="card muted">Body measurements are private.</p>
      ) : tracked.length === 0 ? (
        <p className="card muted">{canEdit ? 'Log your weight or a lift to start tracking.' : 'No measurements yet.'}</p>
      ) : (
        <div className="card">
          <h2 className="section-title">Progress</h2>
          <ul className="measures">
            {tracked.map((t) => {
              const s = series(measurements, t)
              const info = MEASUREMENT_INFO[t]
              const first = s[0].value
              const now = s[s.length - 1].value
              const delta = Math.round((now - first) * 10) / 10
              const good = info.better === 'lower' ? delta < 0 : delta > 0
              return (
                <li key={t} className="measure">
                  <span className="measure-icon" aria-hidden>
                    {info.icon}
                  </span>
                  <div className="measure-main">
                    <span className="measure-label">{info.label}</span>
                    <span className="measure-value">
                      {fmt(now)} {info.unit}
                      {s.length > 1 && delta !== 0 && (
                        <span className={`delta ${good ? 'good' : 'bad'}`}>
                          {delta > 0 ? '+' : ''}
                          {fmt(delta)}
                        </span>
                      )}
                    </span>
                    {info.kind === 'lift' && <small className="muted">Best {fmt(best(measurements, t)!)} {info.unit}</small>}
                  </div>
                  <Sparkline values={s.map((m) => m.value)} better={info.better} />
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {canEdit && recent.length > 0 && (
        <div className="card">
          <h2 className="section-title">Recent entries</h2>
          <ul className="entries">
            {recent.map((m) => (
              <li key={m.id}>
                <span>{MEASUREMENT_INFO[m.type].icon}</span>
                <span>
                  {fmt(m.value)} {MEASUREMENT_INFO[m.type].unit}
                </span>
                <span className="muted">{shortDate.format(new Date(`${m.date}T00:00:00`))}</span>
                <button type="button" className="link-btn danger" onClick={() => onDelete(m)} aria-label="Delete entry">
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
