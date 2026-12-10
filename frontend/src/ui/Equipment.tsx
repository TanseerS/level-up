import { GEAR, GEAR_IDS, type GearId } from '@shared/game/gear'

export function Equipment({ unlocked, equipped }: { unlocked: readonly GearId[]; equipped: readonly GearId[] }) {
  const owned = new Set(unlocked)
  const worn = new Set(equipped)
  return (
    <div className="card">
      <h2 className="section-title">
        Equipment <span className="count">{owned.size}/{GEAR_IDS.length}</span>
      </h2>
      <ul className="gear-grid">
        {GEAR_IDS.map((id) => {
          const item = GEAR[id]
          const has = owned.has(id)
          return (
            <li
              key={id}
              className={`gear${has ? ' owned' : ''}${worn.has(id) ? ' worn' : ''}`}
              title={has ? `${item.name}${worn.has(id) ? ' (equipped)' : ''}` : `Locked: ${item.unlock}`}
            >
              <span className="gear-icon" aria-hidden>
                {has ? item.icon : '🔒'}
              </span>
              <span className="gear-text">
                <span className="gear-name">{item.name}</span>
                {!has && <span className="gear-hint">{item.unlock}</span>}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
