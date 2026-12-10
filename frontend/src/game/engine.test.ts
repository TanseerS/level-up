import { describe, expect, it } from 'vitest'
import {
  CATEGORIES,
  SIZES,
  STATS,
  computeProfile,
  diffProfiles,
  levelFromXp,
  OVERALL_CURVE,
  scoreAchievement,
  STAT_CURVE,
  titleForLevel,
  totalXpForLevel,
  xpToNext,
  type ScoredAchievement,
} from '@shared/game/engine'

function achievement(category: ScoredAchievement['category'], size: (typeof SIZES)[number]): ScoredAchievement {
  return { category, ...scoreAchievement(category, size) }
}

describe('scoreAchievement', () => {
  it('awards XP by size', () => {
    expect(scoreAchievement('LEARNING', 'SMALL').xp).toBe(10)
    expect(scoreAchievement('LEARNING', 'MEDIUM').xp).toBe(50)
    expect(scoreAchievement('LEARNING', 'LARGE').xp).toBe(200)
    expect(scoreAchievement('LEARNING', 'EPIC').xp).toBe(1000)
  })

  it('splits XP into integer stats that always sum to the total', () => {
    for (const c of CATEGORIES) {
      for (const s of SIZES) {
        const { xp, statXp } = scoreAchievement(c, s)
        const sum = STATS.reduce((acc, k) => acc + statXp[k], 0)
        expect(sum).toBe(xp)
        for (const k of STATS) expect(Number.isInteger(statXp[k])).toBe(true)
      }
    }
  })

  it('routes categories to the right primary stat', () => {
    expect(scoreAchievement('STRENGTH', 'MEDIUM').statXp).toMatchObject({ STR: 40, VIT: 10 })
    expect(scoreAchievement('FITNESS', 'MEDIUM').statXp).toMatchObject({ VIT: 40, STR: 10 })
    expect(scoreAchievement('CERTIFICATION', 'LARGE').statXp).toMatchObject({ INT: 140, RANK: 60 })
    expect(scoreAchievement('LANGUAGE', 'MEDIUM').statXp).toMatchObject({ LANG: 40, INT: 10 })
    expect(scoreAchievement('PROMOTION', 'EPIC').statXp).toMatchObject({ RANK: 1000 })
  })
})

describe('levels', () => {
  it('starts at level 1 with no XP', () => {
    expect(levelFromXp(0, OVERALL_CURVE)).toEqual({ level: 1, xpIntoLevel: 0, xpForNext: 100, progress: 0 })
  })

  it('needs 100 XP for level 2 and more for each level after', () => {
    expect(levelFromXp(99, OVERALL_CURVE).level).toBe(1)
    expect(levelFromXp(100, OVERALL_CURVE).level).toBe(2)
    for (let l = 1; l < 30; l++) expect(xpToNext(l + 1, OVERALL_CURVE)).toBeGreaterThan(xpToNext(l, OVERALL_CURVE))
  })

  it('is consistent with totalXpForLevel', () => {
    for (const curve of [OVERALL_CURVE, STAT_CURVE]) {
      for (let l = 1; l < 25; l++) {
        const xp = totalXpForLevel(l, curve)
        expect(levelFromXp(xp, curve).level).toBe(l)
        expect(levelFromXp(xp - 1, curve).level).toBe(Math.max(1, l - 1))
      }
    }
  })

  it('treats negative or fractional XP safely', () => {
    expect(levelFromXp(-50, OVERALL_CURVE).level).toBe(1)
    expect(levelFromXp(100.9, OVERALL_CURVE).level).toBe(2)
  })
})

describe('titles', () => {
  it('starts as a weak squire and rises with level', () => {
    expect(titleForLevel(1)).toBe('Wandering Squire')
    expect(titleForLevel(8)).toBe('Knight Errant')
    expect(titleForLevel(20)).toBe('Commander')
    expect(titleForLevel(99)).toBe('Living Legend')
  })
})

describe('computeProfile', () => {
  it('returns a weak level-1 hero for no achievements', () => {
    const p = computeProfile([])
    expect(p.overall.level).toBe(1)
    expect(p.title).toBe('Wandering Squire')
    expect(p.growth).toEqual({ muscle: 0, lean: 0, posture: 0 })
  })

  it('totals XP, stats and category counts', () => {
    const p = computeProfile([
      achievement('CERTIFICATION', 'LARGE'),
      achievement('PROMOTION', 'EPIC'),
      achievement('STRENGTH', 'MEDIUM'),
    ])
    expect(p.totalXp).toBe(1250)
    expect(p.stats.RANK.xp).toBe(1060)
    expect(p.stats.STR.xp).toBe(40)
    expect(p.counts.CERTIFICATION).toBe(1)
    expect(p.counts.PROMOTION).toBe(1)
    expect(p.overall.level).toBeGreaterThan(1)
  })

  it('grows muscle from STR and leanness from VIT, capped at 1', () => {
    const lifter = computeProfile(Array.from({ length: 60 }, () => achievement('STRENGTH', 'EPIC')))
    expect(lifter.growth.muscle).toBe(1)
    expect(lifter.growth.lean).toBeGreaterThan(0)
    expect(lifter.growth.lean).toBeLessThan(1)

    const runner = computeProfile([achievement('FITNESS', 'LARGE')])
    expect(runner.growth.lean).toBeGreaterThan(runner.growth.muscle)
  })
})

describe('diffProfiles', () => {
  it('detects level ups, title changes and stat ups', () => {
    const before = computeProfile([])
    const after = computeProfile([achievement('PROMOTION', 'EPIC')])
    const diff = diffProfiles(before, after)
    expect(diff.levelUp).toMatchObject({ from: 1, titleChanged: true })
    expect(diff.statUps.map((s) => s.stat)).toEqual(['RANK'])
  })

  it('reports nothing when nothing changed', () => {
    const p = computeProfile([achievement('LEARNING', 'SMALL')])
    expect(diffProfiles(p, p)).toEqual({ levelUp: null, statUps: [] })
  })
})
