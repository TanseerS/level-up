import { nextTitle, type Profile } from '@shared/game/engine'

export function HeroCard({ profile, name }: { profile: Profile; name: string }) {
  const { overall } = profile
  const upcoming = nextTitle(overall.level)
  return (
    <div className="card hero-card">
      <p className="hero-name">{name}</p>
      <p className="hero-title">{profile.title}</p>
      <h1 className="hero-level">Level {overall.level}</h1>
      <div
        className="bar xp-bar"
        role="progressbar"
        aria-label="Experience"
        aria-valuenow={overall.xpIntoLevel}
        aria-valuemin={0}
        aria-valuemax={overall.xpForNext}
      >
        <div className="bar-fill" style={{ width: `${overall.progress * 100}%` }} />
      </div>
      <p className="muted">
        {overall.xpIntoLevel.toLocaleString()} / {overall.xpForNext.toLocaleString()} XP to level {overall.level + 1}
      </p>
      <p className="muted small">
        {profile.totalXp.toLocaleString()} total XP
        {upcoming && (
          <>
            {' '}
            · <span className="accent">{upcoming.title}</span> at level {upcoming.level}
          </>
        )}
      </p>
    </div>
  )
}
