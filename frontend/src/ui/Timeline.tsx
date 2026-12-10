import { CATEGORY_INFO } from '@shared/game/engine'
import type { Achievement } from '../data/types'

type Props = {
  achievements: Achievement[]
  canEdit: boolean
  loading: boolean
  onToggleVisibility: (a: Achievement) => void
  onDelete: (a: Achievement) => void
}

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

function formatDate(date: string) {
  return dateFormat.format(new Date(`${date}T00:00:00`))
}

export function Timeline({ achievements, canEdit, loading, onToggleVisibility, onDelete }: Props) {
  return (
    <div className="card">
      <h2 className="section-title">Adventure log</h2>
      {loading && achievements.length === 0 ? (
        <p className="muted">Loading the chronicles…</p>
      ) : achievements.length === 0 ? (
        <p className="muted">
          No deeds yet. Every legend starts somewhere{canEdit ? ', so log your first achievement.' : '.'}
        </p>
      ) : (
        <ol className="timeline">
          {achievements.map((a) => {
            const info = CATEGORY_INFO[a.category]
            const secret = a.visibility === 'SECRET'
            return (
              <li key={a.id} className={`entry${secret ? ' secret' : ''}`}>
                <span className="entry-icon" aria-hidden>
                  {secret && a.redacted ? '🔒' : info.icon}
                </span>
                <div className="entry-body">
                  <div className="entry-top">
                    <span className="entry-title">{a.title}</span>
                    <span className="entry-xp">+{a.xp} XP</span>
                  </div>
                  <div className="entry-meta">
                    <span>{formatDate(a.date)}</span>
                    <span>· {info.label}</span>
                    <span className={`chip size-${a.size.toLowerCase()}`}>{a.size.toLowerCase()}</span>
                    {secret && <span className="chip">secret</span>}
                    {a.proofUrl && (
                      <a className="proof" href={a.proofUrl} target="_blank" rel="noreferrer noopener">
                        ✓ proof
                      </a>
                    )}
                  </div>
                  {a.description && <p className="entry-desc">{a.description}</p>}
                  {canEdit && (
                    <div className="entry-actions">
                      <button type="button" className="link-btn" onClick={() => onToggleVisibility(a)}>
                        {secret ? 'Make public' : 'Make secret'}
                      </button>
                      <button type="button" className="link-btn danger" onClick={() => onDelete(a)}>
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
