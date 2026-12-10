import { computeProfile, OVERALL_CURVE, levelFromXp, STATS, type StatKey } from './engine'
import { isPersonalRecord, series, type Measurement } from './measurements'
import type { Quest } from './quests'
import { streakReachedOn } from './streaks'
import { sortOldestFirst, type Achievement } from './types'

/** Meta-achievements: badges earned for patterns across many achievements. */
export const BADGES = {
  firstSteps: { name: 'First Steps', icon: '👣', description: 'Log your first achievement' },
  firstCert: { name: 'Certified', icon: '📜', description: 'Earn your first certification' },
  tripleCert: { name: 'Triple Certified', icon: '🎓', description: 'Earn 3 certifications' },
  promoted: { name: 'Promoted', icon: '📈', description: 'Get your first promotion' },
  polyglot: { name: 'Polyglot', icon: '🌍', description: 'Reach 3 large or epic language milestones' },
  epic: { name: 'Epic Feat', icon: '🐉', description: 'Log an epic achievement' },
  ironWill: { name: 'Iron Will', icon: '🔥', description: 'Train 12 weeks in a row' },
  bookworm: { name: 'Bookworm', icon: '📚', description: 'Learn something 8 weeks in a row' },
  yearOfGrowth: { name: 'Year of Growth', icon: '🌱', description: 'Gain 4+ levels in one calendar year' },
  seasoned: { name: 'Seasoned', icon: '⚔️', description: 'Reach level 10' },
  renaissance: { name: 'Renaissance', icon: '🎭', description: 'Get every attribute to level 3' },
  centurion: { name: 'Centurion', icon: '💯', description: 'Log 100 achievements' },
  questMaster: { name: 'Quest Master', icon: '🗺️', description: 'Complete 5 quests' },
  onTime: { name: 'Punctual', icon: '⏰', description: 'Complete a quest before its deadline' },
  heavyLifter: { name: 'Heavy Lifter', icon: '🏋️', description: 'Set a new personal record on a lift' },
  transformation: { name: 'Transformation', icon: '🦋', description: 'Lose 5 kg from your first weigh-in' },
} as const satisfies Record<string, { name: string; icon: string; description: string }>

export type BadgeId = keyof typeof BADGES
export const BADGE_IDS = Object.keys(BADGES) as BadgeId[]

export type EarnedBadge = { id: BadgeId; earnedAt: string }

type BadgeInput = {
  achievements: readonly Achievement[]
  quests: readonly Quest[]
  measurements: readonly Measurement[]
}

function nth<T>(list: readonly T[], n: number): T | undefined {
  return list[n - 1]
}

/** Date each badge was first earned, found by replaying history in order. */
export function computeBadges({ achievements, quests, measurements }: BadgeInput): EarnedBadge[] {
  const log = sortOldestFirst(achievements)
  const earned = new Map<BadgeId, string>()
  const set = (id: BadgeId, date: string | undefined | null) => {
    if (date) earned.set(id, date)
  }

  set('firstSteps', log[0]?.date)
  const certs = log.filter((a) => a.category === 'CERTIFICATION')
  set('firstCert', certs[0]?.date)
  set('tripleCert', nth(certs, 3)?.date)
  set('promoted', log.find((a) => a.category === 'PROMOTION')?.date)
  set('polyglot', nth(log.filter((a) => a.category === 'LANGUAGE' && (a.size === 'LARGE' || a.size === 'EPIC')), 3)?.date)
  set('epic', log.find((a) => a.size === 'EPIC')?.date)
  set('centurion', nth(log, 100)?.date)
  set('ironWill', streakReachedOn(log, 'training', 12))
  set('bookworm', streakReachedOn(log, 'learning', 8))

  // Replay XP for level-based badges.
  let xp = 0
  const statXp = Object.fromEntries(STATS.map((s) => [s, 0])) as Record<StatKey, number>
  let year = ''
  let levelAtYearStart = 1
  for (const a of log) {
    const y = a.date.slice(0, 4)
    if (y !== year) {
      year = y
      levelAtYearStart = levelFromXp(xp, OVERALL_CURVE).level
    }
    xp += a.xp
    for (const s of STATS) statXp[s] += a.statXp[s] ?? 0
    const level = levelFromXp(xp, OVERALL_CURVE).level
    if (!earned.has('seasoned') && level >= 10) set('seasoned', a.date)
    if (!earned.has('yearOfGrowth') && level - levelAtYearStart >= 4) set('yearOfGrowth', a.date)
    if (!earned.has('renaissance')) {
      const p = computeProfile([{ category: a.category, xp: 0, statXp }])
      if (STATS.every((s) => p.stats[s].level >= 3)) set('renaissance', a.date)
    }
  }

  const done = quests
    .filter((q) => q.status === 'COMPLETED' && q.completedAt)
    .map((q) => ({ q, on: q.completedAt!.slice(0, 10) }))
    .sort((a, b) => a.on.localeCompare(b.on))
  set('questMaster', nth(done, 5)?.on)
  set('onTime', done.find(({ q, on }) => on <= q.targetDate)?.on)

  const prs = measurements.filter((m) => isPersonalRecord(measurements, m)).map((m) => m.date).sort()
  set('heavyLifter', prs[0])
  const weight = series(measurements, 'WEIGHT')
  if (weight.length) set('transformation', weight.find((m) => m.value <= weight[0].value - 5)?.date)

  return BADGE_IDS.filter((id) => earned.has(id)).map((id) => ({ id, earnedAt: earned.get(id)! }))
}

/** Badges in `after` that weren't in `before`. */
export function newBadges(before: readonly EarnedBadge[], after: readonly EarnedBadge[]): BadgeId[] {
  const had = new Set(before.map((b) => b.id))
  return after.filter((b) => !had.has(b.id)).map((b) => b.id)
}
