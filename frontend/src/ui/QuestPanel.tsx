import { useState } from 'react'
import { CATEGORY_INFO, SIZE_XP } from '@shared/game/engine'
import { MEASUREMENT_INFO } from '@shared/game/measurements'
import { isOverdue, ON_TIME_BONUS, type Quest } from '@shared/game/quests'
import { localToday } from '../data/types'

type Props = {
  quests: Quest[]
  canEdit: boolean
  progressOf: (q: Quest) => number
  onNew: () => void
  onProgress: (q: Quest, progress: number) => void
  onComplete: (q: Quest) => Promise<void>
  onAbandon: (q: Quest) => void
  onDelete: (q: Quest) => void
}

const dayFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const fmtDate = (d: string) => dayFmt.format(new Date(`${d}T00:00:00`))

function daysLeft(target: string, today: string) {
  return Math.round((Date.parse(target) - Date.parse(today)) / 86400000)
}

function ManualProgress({ q, onCommit }: { q: Quest; onCommit: (p: number) => void }) {
  const [value, setValue] = useState(q.progress)
  return (
    <input
      type="range"
      min={0}
      max={100}
      step={5}
      value={value}
      aria-label="Progress"
      onChange={(e) => setValue(Number(e.target.value))}
      onPointerUp={() => value !== q.progress && onCommit(value)}
      onKeyUp={() => value !== q.progress && onCommit(value)}
    />
  )
}

function QuestCard({ q, canEdit, progress, onProgress, onComplete, onAbandon, onDelete }: Omit<Props, 'quests' | 'onNew' | 'progressOf'> & { q: Quest; progress: number }) {
  const [busy, setBusy] = useState(false)
  const today = localToday()
  const overdue = isOverdue(q, today)
  const left = daysLeft(q.targetDate, today)
  const tracked = q.measurementType != null
  const ready = !tracked || progress >= 1
  const reward = Math.round(SIZE_XP[q.size] * (overdue ? 1 : ON_TIME_BONUS))
  const info = q.measurementType ? MEASUREMENT_INFO[q.measurementType] : null

  return (
    <li className={`quest ${q.status.toLowerCase()}${overdue ? ' overdue' : ''}`}>
      <div className="quest-head">
        <span className="quest-icon" aria-hidden>
          {q.redacted ? '🔒' : CATEGORY_INFO[q.category].icon}
        </span>
        <span className="quest-title">{q.title}</span>
        {q.status === 'ACTIVE' && <span className="chip">+{reward} XP</span>}
        {q.status === 'COMPLETED' && <span className="chip done">✓ Done</span>}
        {q.status === 'ABANDONED' && <span className="chip">Abandoned</span>}
      </div>
      {q.description && <p className="quest-desc">{q.description}</p>}
      <div className="bar">
        <div className="bar-fill quest-fill" style={{ width: `${progress * 100}%` }} />
      </div>
      <div className="quest-meta">
        <span>{Math.round(progress * 100)}%</span>
        {info && q.startValue != null && q.targetValue != null && (
          <span>
            {info.icon} {q.startValue} → {q.targetValue} {info.unit}
          </span>
        )}
        {q.status === 'ACTIVE' ? (
          <span className={overdue ? 'overdue-text' : ''}>
            {overdue ? `⚠ Overdue since ${fmtDate(q.targetDate)}` : left === 0 ? 'Due today' : `${left} day${left === 1 ? '' : 's'} left`}
          </span>
        ) : (
          q.completedAt && <span>Completed {fmtDate(q.completedAt.slice(0, 10))}</span>
        )}
      </div>
      {canEdit && q.status === 'ACTIVE' && (
        <div className="quest-actions">
          {!tracked && <ManualProgress q={q} onCommit={(p) => onProgress(q, p)} />}
          <button
            type="button"
            className="btn primary small-btn"
            disabled={!ready || busy}
            title={ready ? 'Claim the reward' : 'Reach the target measurement to claim'}
            onClick={async () => {
              setBusy(true)
              try {
                await onComplete(q)
              } finally {
                setBusy(false)
              }
            }}
          >
            {busy ? 'Claiming…' : '🏆 Claim reward'}
          </button>
          <button type="button" className="link-btn" onClick={() => onAbandon(q)}>
            Abandon
          </button>
        </div>
      )}
      {canEdit && q.status !== 'ACTIVE' && (
        <div className="quest-actions">
          <button type="button" className="link-btn danger" onClick={() => onDelete(q)}>
            Delete
          </button>
        </div>
      )}
    </li>
  )
}

/** Goals with deadlines, progress bars and bonus XP for finishing on time. */
export function QuestPanel(props: Props) {
  const { quests, canEdit, progressOf, onNew } = props
  const active = quests.filter((q) => q.status === 'ACTIVE').sort((a, b) => a.targetDate.localeCompare(b.targetDate))
  const done = quests
    .filter((q) => q.status !== 'ACTIVE')
    .sort((a, b) => (b.completedAt ?? b.createdAt).localeCompare(a.completedAt ?? a.createdAt))

  return (
    <>
      <div className="card">
        <h2 className="section-title">
          Active quests <span className="count">{active.length}</span>
          {canEdit && (
            <button type="button" className="btn ghost small-btn title-action" onClick={onNew}>
              ＋ New quest
            </button>
          )}
        </h2>
        {active.length === 0 ? (
          <p className="muted">{canEdit ? 'Set a goal with a deadline. Finish on time for bonus XP.' : 'No active quests.'}</p>
        ) : (
          <ul className="quests">
            {active.map((q) => (
              <QuestCard key={q.id} {...props} q={q} progress={progressOf(q)} />
            ))}
          </ul>
        )}
      </div>
      {done.length > 0 && (
        <div className="card">
          <h2 className="section-title">
            Quest log <span className="count">{done.length}</span>
          </h2>
          <ul className="quests">
            {done.map((q) => (
              <QuestCard key={q.id} {...props} q={q} progress={progressOf(q)} />
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
