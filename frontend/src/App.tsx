import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'
import { findModel } from './scene/models'
import { Stage } from './scene/Stage'
import type { HeroGrowth } from '@shared/game/engine'
import { equippedGear, GEAR_IDS, unlockedGear, type GearId } from '@shared/game/gear'
import { worldTier, type WorldTier } from '@shared/game/world'
import { HERO_NAME } from './config'
import { useBackend } from './data/useBackend'
import type { Achievement, AchievementInput } from './data/types'
import { isMuted, playLevelUp, playXp, setMuted } from './game/sound'
import { useGame, type LogResult } from './game/useGame'
import type { BurstEvent } from './scene/Burst'
import { Equipment } from './ui/Equipment'
import { HeroCard } from './ui/HeroCard'
import { LevelUpBanner } from './ui/LevelUpBanner'
import { LoginForm } from './ui/LoginForm'
import { LogAchievementForm } from './ui/LogAchievementForm'
import { Modal } from './ui/Modal'
import { SettingsForm } from './ui/SettingsForm'
import { StageHud } from './ui/StageHud'
import { StatList } from './ui/StatList'
import { TrophyHall } from './ui/TrophyHall'
import { Timeline } from './ui/Timeline'

type Theme = 'dark' | 'light'

function getInitialTheme(): Theme {
  const saved = localStorage.getItem('theme')
  if (saved === 'dark' || saved === 'light') return saved
  return 'dark'
}

/** Dev-only: `?growth=0.7` (or `?growth=muscle:1,lean:0.5,posture:1`) previews body growth. */
function devGrowthOverride(): HeroGrowth | null {
  if (!import.meta.env.DEV) return null
  const raw = new URLSearchParams(location.search).get('growth')
  if (!raw) return null
  const g: HeroGrowth = { muscle: 0, lean: 0, posture: 0 }
  if (!raw.includes(':')) {
    const v = Number(raw)
    return { muscle: v, lean: v, posture: v }
  }
  for (const part of raw.split(',')) {
    const [k, v] = part.split(':')
    if (k in g) g[k as keyof HeroGrowth] = Number(v)
  }
  return g
}

/** Dev-only: `?gear=all` or `?gear=ironShield,sword` previews gear. */
function devGearOverride(): GearId[] | null {
  if (!import.meta.env.DEV) return null
  const raw = new URLSearchParams(location.search).get('gear')
  if (!raw) return null
  if (raw === 'all') return [...GEAR_IDS]
  return raw.split(',').filter((id): id is GearId => (GEAR_IDS as string[]).includes(id))
}

/** Dev-only: `?model=shino` previews a hero model. */
function devModelOverride(): string | null {
  if (!import.meta.env.DEV) return null
  return new URLSearchParams(location.search).get('model')
}

/** Dev-only: `?world=2` previews a world tier. */
function devTierOverride(): WorldTier | null {
  if (!import.meta.env.DEV) return null
  const raw = new URLSearchParams(location.search).get('world')
  return raw === null ? null : (Math.max(0, Math.min(3, Number(raw) || 0)) as WorldTier)
}

function App() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme)
  const [logOpen, setLogOpen] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [celebration, setCelebration] = useState<BurstEvent | null>(null)
  const [banner, setBanner] = useState<LogResult | null>(null)
  const [muted, setMutedState] = useState(isMuted)

  const session = useBackend()
  const { backend, canEdit } = session
  const game = useGame(backend, canEdit)
  const growth = devGrowthOverride() ?? game.growth
  const unlocked = useMemo(() => devGearOverride() ?? unlockedGear(game.profile), [game.profile])
  const equipped = useMemo(() => equippedGear(unlocked), [unlocked])
  const model = findModel(devModelOverride() ?? game.data.settings.heroModel)
  const tier = devTierOverride() ?? worldTier(game.profile)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }, [theme])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(id)
  }, [toast])

  const closeLog = useCallback(() => setLogOpen(false), [])
  const closeLogin = useCallback(() => setLoginOpen(false), [])
  const closeBanner = useCallback(() => setBanner(null), [])
  const closeSettings = useCallback(() => setSettingsOpen(false), [])

  async function handleLog(input: AchievementInput) {
    const result = await game.log(input)
    setLogOpen(false)
    const big = result.diff.levelUp !== null || result.gear.length > 0 || result.world !== null
    setCelebration({ id: Date.now(), big })
    if (big || result.diff.statUps.length > 0) setBanner(result)
    if (big) playLevelUp()
    else playXp()
    setToast(`+${result.achievement.xp} XP: ${result.achievement.title}`)
  }

  async function handleToggleVisibility(a: Achievement) {
    try {
      await game.setVisibility(a.id, a.visibility === 'SECRET' ? 'PUBLIC' : 'SECRET')
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Could not update visibility.')
    }
  }

  async function handleDelete(a: Achievement) {
    if (!confirm(`Delete “${a.title}”? Its XP will be removed.`)) return
    try {
      await game.remove(a.id)
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Could not delete.')
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">⚔</span>
          <span>Level Up</span>
        </div>
        <div className="topbar-actions">
          {backend?.mode === 'local' && (
            <span className="chip" title="No cloud backend configured: data is saved in this browser only">
              Local mode
            </span>
          )}
          {session.auth &&
            (session.owner ? (
              <button type="button" className="btn ghost small-btn" onClick={() => void session.signOut()} title={session.owner}>
                Sign out
              </button>
            ) : (
              <button type="button" className="icon-btn" aria-label="Owner sign in" title="Owner sign in" onClick={() => setLoginOpen(true)}>
                🔑
              </button>
            ))}
          {canEdit && (
            <button type="button" className="icon-btn" aria-label="Settings" title="Settings" onClick={() => setSettingsOpen(true)}>
              ⚙
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            title={muted ? 'Unmute sounds' : 'Mute sounds'}
            onClick={() => {
              setMuted(!muted)
              setMutedState(!muted)
            }}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Toggle theme"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>
        </div>
      </header>

      <main className="layout">
        <section className="stage" aria-label="Hero">
          <Stage model={model} growth={growth} gear={equipped} celebration={celebration} time={theme === 'light' ? 'day' : 'night'} tier={tier} />
          <StageHud profile={game.profile} name={HERO_NAME} tier={tier} />
          {banner && <LevelUpBanner result={banner} onDone={closeBanner} />}
          {canEdit && (
            <button type="button" className="btn primary log-btn" onClick={() => setLogOpen(true)}>
              ＋ Log achievement
            </button>
          )}
        </section>

        <aside className="panel">
          <HeroCard profile={game.profile} name={HERO_NAME} />
          <StatList profile={game.profile} />
          <Equipment unlocked={unlocked} equipped={equipped} />
          <TrophyHall achievements={game.achievements} />
          {game.error && (
            <p className="error card">
              {game.error}{' '}
              <button type="button" className="link-btn" onClick={() => void game.reload()}>
                Retry
              </button>
            </p>
          )}
          <Timeline
            achievements={game.achievements}
            canEdit={canEdit}
            loading={game.loading}
            onToggleVisibility={(a) => void handleToggleVisibility(a)}
            onDelete={(a) => void handleDelete(a)}
          />
          <p className="credit">
            Hero model: {model.credit} (
            <a href={model.licenseUrl} target="_blank" rel="noreferrer">
              {model.license}
            </a>
            )
          </p>
        </aside>
      </main>

      {logOpen && (
        <Modal title="Log an achievement" onClose={closeLog}>
          <LogAchievementForm onSubmit={handleLog} onCancel={closeLog} />
        </Modal>
      )}

      {settingsOpen && (
        <Modal title="Settings" onClose={closeSettings}>
          <SettingsForm
            settings={game.data.settings}
            onCancel={closeSettings}
            onSave={async (s) => {
              await game.saveSettings(s)
              setSettingsOpen(false)
              setToast('Settings saved.')
            }}
          />
        </Modal>
      )}

      {loginOpen && session.auth && (
        <Modal title="Owner sign in" onClose={closeLogin}>
          <LoginForm
            auth={session.auth}
            onCancel={closeLogin}
            onDone={() => {
              setLoginOpen(false)
              void session.refreshOwner()
              setToast('Welcome back, hero.')
            }}
          />
        </Modal>
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}

export default App
