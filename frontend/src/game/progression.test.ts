import { describe, expect, it } from 'vitest'
import { computeBadges, newBadges } from '@shared/game/badges'
import { scoreAchievement, type Category, type Size } from '@shared/game/engine'
import type { Measurement } from '@shared/game/measurements'
import type { Quest } from '@shared/game/quests'
import { reviewYears, yearReview } from '@shared/game/review'
import { DEFAULT_SETTINGS } from '@shared/game/settings'
import { computeStreak, flameLevel, rustyStats, streakReachedOn, weekIndex } from '@shared/game/streaks'
import type { Achievement, GameData } from '@shared/game/types'
import { worldTier } from '@shared/game/world'
import { computeProfile } from '@shared/game/engine'

let n = 0
function a(category: Category, date: string, size: Size = 'MEDIUM', extra: Partial<Achievement> = {}): Achievement {
  return {
    id: `a${++n}`,
    title: `${category} ${n}`,
    description: null,
    category,
    size,
    date,
    proofUrl: null,
    visibility: 'PUBLIC',
    createdAt: `${date}T08:00:00.000Z`,
    ...scoreAchievement(category, size),
    ...extra,
  }
}

const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10)

function data(achievements: Achievement[], extra: Partial<GameData> = {}): GameData {
  return { achievements, quests: [], measurements: [], settings: DEFAULT_SETTINGS, ...extra }
}

describe('streaks', () => {
  it('uses Monday-based weeks', () => {
    // 2026-12-06 is a Sunday, 2026-12-07 a Monday.
    expect(weekIndex('2026-12-07')).toBe(weekIndex('2026-12-13'))
    expect(weekIndex('2026-12-06')).toBe(weekIndex('2026-12-07') - 1)
  })

  it('counts consecutive weeks and keeps the streak alive until the week ends', () => {
    const log = [0, 7, 14, 21].map((d) => a('FITNESS', addDays('2026-11-09', d)))
    // Last entry is in the week of 2026-11-30; on 2026-12-10 (next week) the streak is still alive.
    expect(computeStreak(log, 'training', '2026-12-10')).toEqual({ current: 4, longest: 4, thisWeek: false })
    expect(computeStreak(log, 'training', '2026-12-17').current).toBe(0)
    expect(computeStreak(log, 'learning', '2026-12-10').current).toBe(0)
    expect(computeStreak(log, 'any', '2026-12-03')).toEqual({ current: 4, longest: 4, thisWeek: true })
  })

  it('finds when a run first hit n weeks', () => {
    const log = [0, 7, 21, 28, 35].map((d) => a('STRENGTH', addDays('2026-01-05', d)))
    expect(streakReachedOn(log, 'training', 3)).toBe(addDays('2026-01-05', 35))
    expect(streakReachedOn(log, 'training', 4)).toBeNull()
  })

  it('maps weeks to flames', () => {
    expect([1, 2, 4, 12].map(flameLevel)).toEqual([0, 1, 2, 3])
  })

  it('marks stats rusty after 30 idle days', () => {
    const log = [a('FITNESS', '2026-10-01'), a('LEARNING', '2026-12-01')]
    const rusty = rustyStats(log, '2026-12-10')
    expect(rusty).toContain('VIT')
    expect(rusty).not.toContain('INT')
    expect(rusty).not.toContain('LANG') // never trained
  })
})

describe('badges', () => {
  it('replays history to find when badges were earned', () => {
    const log = [
      a('LEARNING', '2025-03-01', 'SMALL'),
      a('CERTIFICATION', '2025-05-01', 'LARGE'),
      a('PROMOTION', '2026-02-01', 'EPIC'),
      ...['2026-03-01', '2026-04-01', '2026-05-01'].map((d) => a('LANGUAGE', d, 'LARGE')),
    ]
    const ids = Object.fromEntries(computeBadges(data(log)).map((b) => [b.id, b.earnedAt]))
    expect(ids.firstSteps).toBe('2025-03-01')
    expect(ids.firstCert).toBe('2025-05-01')
    expect(ids.promoted).toBe('2026-02-01')
    expect(ids.epic).toBe('2026-02-01')
    expect(ids.polyglot).toBe('2026-05-01')
    expect(ids.yearOfGrowth).toBeUndefined() // only levels 2 → 4 in 2026
    expect(ids.tripleCert).toBeUndefined()
  })

  it('awards Year of Growth for 4 levels inside one calendar year', () => {
    const log = ['2026-01-10', '2026-04-10', '2026-08-10'].map((d) => a('LEARNING', d, 'EPIC'))
    // 1000 XP → Lv 4, 2000 XP → Lv 5 (4 levels gained since Jan 1).
    expect(computeBadges(data(log)).find((b) => b.id === 'yearOfGrowth')?.earnedAt).toBe('2026-04-10')
  })

  it('awards quest, PR and weight badges', () => {
    const quest = (completedAt: string, targetDate: string): Quest => ({
      id: `q${++n}`,
      title: 'q',
      description: null,
      category: 'FITNESS',
      size: 'MEDIUM',
      targetDate,
      status: 'COMPLETED',
      visibility: 'PUBLIC',
      measurementType: null,
      startValue: null,
      targetValue: null,
      progress: 100,
      createdAt: '2026-01-01T00:00:00Z',
      completedAt,
    })
    const ms: Measurement[] = [
      { id: 'w1', type: 'WEIGHT', value: 90, date: '2026-01-01', createdAt: '2026-01-01T00:00:00Z' },
      { id: 'w2', type: 'WEIGHT', value: 84.5, date: '2026-06-01', createdAt: '2026-06-01T00:00:00Z' },
      { id: 'b1', type: 'BENCH', value: 60, date: '2026-01-01', createdAt: '2026-01-01T00:00:00Z' },
      { id: 'b2', type: 'BENCH', value: 70, date: '2026-03-01', createdAt: '2026-03-01T00:00:00Z' },
    ]
    const ids = Object.fromEntries(
      computeBadges(data([], { quests: [quest('2026-02-10T10:00:00Z', '2026-02-01'), quest('2026-03-01T10:00:00Z', '2026-03-05')], measurements: ms })).map(
        (b) => [b.id, b.earnedAt],
      ),
    )
    expect(ids.onTime).toBe('2026-03-01')
    expect(ids.questMaster).toBeUndefined()
    expect(ids.heavyLifter).toBe('2026-03-01')
    expect(ids.transformation).toBe('2026-06-01')
  })

  it('reports newly earned badges', () => {
    expect(newBadges([{ id: 'firstSteps', earnedAt: 'x' }], [{ id: 'firstSteps', earnedAt: 'x' }, { id: 'epic', earnedAt: 'y' }])).toEqual(['epic'])
  })
})

describe('year review and world', () => {
  it('summarises a calendar year', () => {
    const log = [
      a('LEARNING', '2025-06-01', 'LARGE'),
      a('CERTIFICATION', '2026-01-15', 'LARGE'),
      a('PROMOTION', '2026-07-01', 'EPIC', { visibility: 'SECRET', redacted: true, title: 'Secret quest' }),
      a('FITNESS', '2026-07-02', 'SMALL'),
    ]
    const r = yearReview(data(log), 2026)
    expect(r.achievements).toBe(3)
    expect(r.xp).toBe(1210)
    expect(r.levelEnd).toBeGreaterThan(r.levelStart)
    expect(r.certifications).toEqual([log[1].title])
    expect(r.promotions).toEqual([])
    expect(r.counts.PROMOTION).toBe(1)
    expect(r.bestMonth).toBe(7)
    expect(r.topStat).toBe('RANK')
    expect(reviewYears(data(log))).toEqual([2026, 2025])
  })

  it('upgrades the world one tier per promotion', () => {
    const promos = (k: number) => computeProfile(Array.from({ length: k }, (_, i) => a('PROMOTION', `2026-0${i + 1}-01`)))
    expect([0, 1, 2, 3, 5].map((k) => worldTier(promos(k)))).toEqual([0, 1, 2, 3, 3])
  })
})
