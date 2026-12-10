import { BADGE_IDS, BADGES, type EarnedBadge } from '@shared/game/badges'

const dayFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

/** All meta-badges: earned ones glow, locked ones show how to earn them. */
export function BadgeGrid({ earned }: { earned: EarnedBadge[] }) {
  const when = new Map(earned.map((b) => [b.id, b.earnedAt]))
  return (
    <div className="card">
      <h2 className="section-title">
        Badges{' '}
        <span className="count">
          {earned.length}/{BADGE_IDS.length}
        </span>
      </h2>
      <ul className="badges">
        {BADGE_IDS.map((id) => {
          const b = BADGES[id]
          const at = when.get(id)
          return (
            <li key={id} className={`badge${at ? ' earned' : ''}`} title={b.description}>
              <span className="badge-icon" aria-hidden>
                {at ? b.icon : '🔒'}
              </span>
              <span className="badge-name">{b.name}</span>
              <small>{at ? dayFmt.format(new Date(`${at}T00:00:00`)) : b.description}</small>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
