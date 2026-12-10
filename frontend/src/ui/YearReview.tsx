import { useEffect, useMemo, useState } from 'react'
import { BADGES } from '@shared/game/badges'
import { STAT_INFO } from '@shared/game/engine'
import { yearReview, type YearReview as Review } from '@shared/game/review'
import type { GameData } from '../data/types'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

type Tile = { label: string; value: string; icon: string }

function tiles(r: Review): Tile[] {
  const t: Tile[] = [
    { icon: '⭐', label: 'XP earned', value: r.xp.toLocaleString() },
    { icon: '📜', label: 'Achievements', value: String(r.achievements) },
    { icon: '🎓', label: 'Certifications', value: String(r.counts.CERTIFICATION) },
    { icon: '📈', label: 'Promotions', value: String(r.counts.PROMOTION) },
  ]
  if (r.topStat) t.push({ icon: '💎', label: 'Top attribute', value: STAT_INFO[r.topStat].label })
  if (r.bestMonth) t.push({ icon: '📅', label: 'Best month', value: MONTHS[r.bestMonth - 1] })
  t.push({ icon: '🔥', label: 'Longest streak', value: `${r.longestStreak} wk${r.longestStreak === 1 ? '' : 's'}` })
  t.push({ icon: '🗺️', label: 'Quests done', value: String(r.questsCompleted) })
  if (r.weightChange != null) t.push({ icon: '⚖️', label: 'Weight change', value: `${r.weightChange > 0 ? '+' : ''}${r.weightChange} kg` })
  if (r.personalRecords > 0) t.push({ icon: '🏋️', label: 'Lift PRs', value: String(r.personalRecords) })
  return t
}

/** Renders the review as a 1080×1350 PNG for sharing. */
async function renderPng(r: Review, name: string): Promise<Blob> {
  const W = 1080
  const H = 1350
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  const bg = g.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#1b1830')
  bg.addColorStop(1, '#0b0c12')
  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  g.strokeStyle = 'rgba(224,176,79,0.6)'
  g.lineWidth = 4
  g.strokeRect(36, 36, W - 72, H - 72)

  const font = (size: number, weight = 600) => `${weight} ${size}px system-ui, -apple-system, Segoe UI, sans-serif`
  g.textAlign = 'center'
  g.fillStyle = '#e0b04f'
  g.font = font(34, 700)
  g.fillText('⚔  YEAR IN REVIEW  ⚔', W / 2, 130)
  g.fillStyle = '#f4f1ea'
  g.font = font(96, 800)
  g.fillText(`${name}'s ${r.year}`, W / 2, 245)
  g.font = font(44, 600)
  g.fillStyle = '#c9c3d6'
  const lv = r.levelEnd > r.levelStart ? `Level ${r.levelStart} → ${r.levelEnd}` : `Level ${r.levelEnd}`
  g.fillText(`${lv}  ·  ${r.titleEnd}`, W / 2, 320)

  const ts = tiles(r).slice(0, 8)
  const cols = 2
  const tw = 450
  const th = 150
  const x0 = (W - cols * tw - 30) / 2
  ts.forEach((t, i) => {
    const x = x0 + (i % cols) * (tw + 30)
    const y = 380 + Math.floor(i / cols) * (th + 24)
    g.fillStyle = 'rgba(255,255,255,0.06)'
    g.beginPath()
    g.roundRect(x, y, tw, th, 22)
    g.fill()
    g.textAlign = 'left'
    g.fillStyle = '#ffffff'
    g.font = font(54, 400)
    g.fillText(t.icon, x + 28, y + 95)
    g.fillStyle = '#9c96aa'
    g.font = font(28, 600)
    g.fillText(t.label.toUpperCase(), x + 115, y + 60)
    g.fillStyle = '#f4f1ea'
    g.font = font(48, 800)
    g.fillText(t.value, x + 115, y + 115)
  })

  g.textAlign = 'center'
  if (r.badges.length) {
    g.fillStyle = '#e0b04f'
    g.font = font(30, 700)
    g.fillText('BADGES EARNED', W / 2, 1135)
    g.font = font(64, 400)
    g.fillText(r.badges.slice(0, 8).map((b) => BADGES[b].icon).join('  '), W / 2, 1215)
  }
  g.fillStyle = '#7c7690'
  g.font = font(28, 500)
  g.fillText(location.host || 'Level Up', W / 2, H - 70)

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not render image'))), 'image/png'))
}

type Props = {
  data: GameData
  years: number[]
  year: number
  name: string
  onYear: (y: number) => void
  onClose: () => void
}

export function YearReview({ data, years, year, name, onYear, onClose }: Props) {
  const r = useMemo(() => yearReview(data, year), [data, year])
  const [status, setStatus] = useState<string | null>(null)
  const link = `${location.origin}${location.pathname}?review=${year}`

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function download() {
    const blob = await renderPng(r, name)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `level-up-${year}.png`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function share() {
    try {
      const blob = await renderPng(r, name)
      const file = new File([blob], `level-up-${year}.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${name}'s ${year} in review`, url: link })
        return
      }
      await navigator.clipboard.writeText(link)
      setStatus('Link copied!')
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return
      setStatus('Could not share. Try downloading instead.')
    }
  }

  return (
    <div className="review-backdrop" role="dialog" aria-modal aria-label={`${year} in review`} onClick={onClose}>
      <div className="review" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="icon-btn review-close" aria-label="Close" onClick={onClose}>
          ✕
        </button>
        <span className="review-kicker">⚔ Year in review ⚔</span>
        <h2 className="review-title">
          {name}'s{' '}
          <select value={year} aria-label="Year" onChange={(e) => onYear(Number(e.target.value))}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </h2>
        <p className="review-level">
          {r.levelEnd > r.levelStart ? (
            <>
              Level {r.levelStart} → <strong>{r.levelEnd}</strong>
            </>
          ) : (
            <>Level {r.levelEnd}</>
          )}{' '}
          · {r.titleEnd}
        </p>
        <ul className="review-tiles">
          {tiles(r).map((t) => (
            <li key={t.label}>
              <span aria-hidden>{t.icon}</span>
              <small>{t.label}</small>
              <strong>{t.value}</strong>
            </li>
          ))}
        </ul>
        {(r.certifications.length > 0 || r.promotions.length > 0) && (
          <ul className="review-list">
            {r.promotions.map((t) => (
              <li key={`p-${t}`}>📈 {t}</li>
            ))}
            {r.certifications.map((t) => (
              <li key={`c-${t}`}>🎓 {t}</li>
            ))}
          </ul>
        )}
        {r.badges.length > 0 && (
          <div className="review-badges">
            {r.badges.map((b) => (
              <span key={b} className="chip" title={BADGES[b].description}>
                {BADGES[b].icon} {BADGES[b].name}
              </span>
            ))}
          </div>
        )}
        <div className="form-actions">
          {status && <span className="muted">{status}</span>}
          <button type="button" className="btn ghost" onClick={() => void download()}>
            ⬇ Download image
          </button>
          <button type="button" className="btn primary" onClick={() => void share()}>
            Share
          </button>
        </div>
      </div>
    </div>
  )
}
