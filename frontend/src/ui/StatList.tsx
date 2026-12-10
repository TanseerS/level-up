import { STAT_INFO, STATS, type Profile, type StatKey } from '@shared/game/engine'
import { FATIGUE_DAYS } from '@shared/game/streaks'

export function StatList({ profile, rusty = [] }: { profile: Profile; rusty?: readonly StatKey[] }) {
  return (
    <div className="card">
      <h2 className="section-title">Attributes</h2>
      <ul className="stats">
        {STATS.map((s) => {
          const stat = profile.stats[s]
          const isRusty = rusty.includes(s)
          return (
            <li
              key={s}
              className={`stat${isRusty ? ' rusty' : ''}`}
              title={isRusty ? `No ${STAT_INFO[s].label} XP in ${FATIGUE_DAYS}+ days` : STAT_INFO[s].description}
            >
              <div className="stat-head">
                <span className={`stat-key stat-${s.toLowerCase()}`}>{s}</span>
                <span className="stat-label">{STAT_INFO[s].label}</span>
                {isRusty && <span className="rust-tag">rusty</span>}
                <span className="stat-level">Lv {stat.level}</span>
              </div>
              <div className="bar thin">
                <div className={`bar-fill stat-fill-${s.toLowerCase()}`} style={{ width: `${stat.progress * 100}%` }} />
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
