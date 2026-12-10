import { STAT_INFO, STATS, type Profile } from '@shared/game/engine'

export function StatList({ profile }: { profile: Profile }) {
  return (
    <div className="card">
      <h2 className="section-title">Attributes</h2>
      <ul className="stats">
        {STATS.map((s) => {
          const stat = profile.stats[s]
          return (
            <li key={s} className="stat" title={STAT_INFO[s].description}>
              <div className="stat-head">
                <span className={`stat-key stat-${s.toLowerCase()}`}>{s}</span>
                <span className="stat-label">{STAT_INFO[s].label}</span>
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
