import { STATS, type Profile } from '@shared/game/engine'

/** Game-style overlay in the corner of the 3D stage. */
export function StageHud({ profile, name }: { profile: Profile; name: string }) {
  return (
    <div className="hud" aria-hidden>
      <div className="hud-level">
        <span className="hud-lv">Lv</span>
        <span className="hud-num">{profile.overall.level}</span>
      </div>
      <div className="hud-info">
        <span className="hud-name">{name}</span>
        <span className="hud-title">{profile.title}</span>
        <div className="hud-xp">
          <div style={{ width: `${profile.overall.progress * 100}%` }} />
        </div>
        <span className="hud-stats">
          {STATS.map((s) => (
            <span key={s} className={`stat-${s.toLowerCase()}`}>
              {s} {profile.stats[s].level}
            </span>
          ))}
        </span>
      </div>
    </div>
  )
}
