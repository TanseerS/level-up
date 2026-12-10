import { CATEGORY_INFO } from '@shared/game/engine'
import type { Achievement } from '../data/types'

const yearMonth = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' })

/** Certifications and promotions displayed as trophies. */
export function TrophyHall({ achievements }: { achievements: Achievement[] }) {
  const trophies = achievements.filter((a) => a.category === 'CERTIFICATION' || a.category === 'PROMOTION')
  if (trophies.length === 0) return null
  return (
    <div className="card">
      <h2 className="section-title">
        Trophy hall <span className="count">{trophies.length}</span>
      </h2>
      <ul className="trophies">
        {trophies.map((a) => {
          const content = (
            <>
              <span className="trophy-icon" aria-hidden>
                {a.redacted ? '🔒' : CATEGORY_INFO[a.category].icon}
              </span>
              <span className="trophy-title">{a.title}</span>
              <span className="trophy-date">{yearMonth.format(new Date(`${a.date}T00:00:00`))}</span>
            </>
          )
          return (
            <li key={a.id} className={`trophy ${a.category.toLowerCase()}`}>
              {a.proofUrl ? (
                <a href={a.proofUrl} target="_blank" rel="noreferrer noopener" title="View proof">
                  {content}
                </a>
              ) : (
                content
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
