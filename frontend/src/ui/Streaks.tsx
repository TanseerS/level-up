import { flameLevel, STREAK_TRACK_IDS, STREAK_TRACKS, type Streak, type StreakTrack } from '@shared/game/streaks'

const FLAMES = ['', '🔥', '🔥🔥', '🔥🔥🔥']

/** Weekly streaks with flame badges that grow at 2, 4 and 12 weeks. */
export function Streaks({ streaks }: { streaks: Record<StreakTrack, Streak> }) {
  return (
    <div className="card">
      <h2 className="section-title">Weekly streaks</h2>
      <ul className="streaks">
        {STREAK_TRACK_IDS.map((t) => {
          const s = streaks[t]
          const flame = flameLevel(s.current)
          return (
            <li key={t} className={`streak${s.current > 0 ? ' live' : ''}`} title={`Best: ${s.longest} week${s.longest === 1 ? '' : 's'}`}>
              <span className="streak-icon" aria-hidden>
                {STREAK_TRACKS[t].icon}
              </span>
              <span className="streak-label">{STREAK_TRACKS[t].label}</span>
              <span className="streak-weeks">
                {s.current} wk{s.current === 1 ? '' : 's'}
                {flame > 0 && (
                  <span className={`flame flame-${flame}`} aria-label={`${flame} flame streak`}>
                    {FLAMES[flame]}
                  </span>
                )}
              </span>
              {s.current > 0 && !s.thisWeek && <small className="streak-warn">Log this week to keep it</small>}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
