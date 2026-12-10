import { useEffect, useState } from 'react'
import './App.css'
import { Stage } from './scene/Stage'

type Theme = 'dark' | 'light'

function getInitialTheme(): Theme {
  const saved = localStorage.getItem('theme')
  if (saved === 'dark' || saved === 'light') return saved
  return 'dark'
}

function App() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme)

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
          <Stage />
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
