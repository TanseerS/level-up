import { useEffect } from 'react'
import { STAT_INFO } from '@shared/game/engine'
import { GEAR } from '@shared/game/gear'
import { WORLD_TIERS } from '@shared/game/world'
import { BADGES } from '@shared/game/badges'
import type { LogResult } from '../game/useGame'

/** Big centered "LEVEL UP" banner for level ups, stat ups and gear unlocks. */
export function LevelUpBanner({ result, onDone }: { result: LogResult; onDone: () => void }) {
  useEffect(() => {
    const id = setTimeout(onDone, 5000)
    return () => clearTimeout(id)
  }, [result, onDone])

  const { diff, gear, world, badges } = result
  const heading = diff.levelUp ? 'Level up!' : world !== null ? 'World upgraded!' : gear.length > 0 ? 'New gear!' : badges.length > 0 ? 'Badge earned!' : 'Stat up!'

  return (
    <button type="button" className="levelup" onClick={onDone} aria-live="polite">
      <span className="levelup-heading">{heading}</span>
      {diff.levelUp && (
        <span className="levelup-sub">
          Level {diff.levelUp.to}
          {diff.levelUp.titleChanged && <> · now a {diff.levelUp.title}</>}
        </span>
      )}
      {diff.statUps.length > 0 && (
        <span className="levelup-chips">
          {diff.statUps.map((s) => (
            <span key={s.stat} className={`chip stat-${s.stat.toLowerCase()}`}>
              {STAT_INFO[s.stat].label} Lv {s.to}
            </span>
          ))}
        </span>
      )}
      {world !== null && (
        <span className="levelup-gear">
          <span>
            {WORLD_TIERS[world].icon} {WORLD_TIERS[world].name}
          </span>
        </span>
      )}
      {badges.length > 0 && (
        <span className="levelup-gear">
          {badges.map((id) => (
            <span key={id}>
              {BADGES[id].icon} {BADGES[id].name}
            </span>
          ))}
        </span>
      )}
      {gear.length > 0 && (
        <span className="levelup-gear">
          {gear.map((id) => (
            <span key={id}>
              {GEAR[id].icon} {GEAR[id].name}
            </span>
          ))}
        </span>
      )}
    </button>
  )
}
