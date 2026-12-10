import { useEffect, useState } from 'react'
import './App.css'
import { Stage } from './scene/Stage'
import { computeProfile, type HeroGrowth } from '@shared/game/engine'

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

function App() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme)
  const profile = computeProfile([])
  const growth = devGrowthOverride() ?? profile.growth

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }, [theme])

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">⚔</span>
          <span>Level Up</span>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Toggle theme"
          onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        >
          {theme === 'dark' ? '☀' : '☾'}
        </button>
      </header>

      <main className="layout">
        <section className="stage" aria-label="Hero">
          <Stage growth={growth} />
        </section>

        <aside className="panel">
          <div className="hero-card">
            <p className="hero-title">Wandering Squire</p>
            <h1 className="hero-level">Level 1</h1>
            <div className="xp-bar" role="progressbar" aria-valuenow={0} aria-valuemin={0} aria-valuemax={100}>
              <div className="xp-fill" style={{ width: '0%' }} />
            </div>
            <p className="muted">0 / 100 XP</p>
          </div>
          <p className="credit">
            Hero model: Seed-san by VirtualCast, Inc. (
            <a href="https://vrm.dev/licenses/1.0/" target="_blank" rel="noreferrer">
              VRM Public License 1.0
            </a>
            )
          </p>
        </aside>
      </main>
    </div>
  )
}

export default App
