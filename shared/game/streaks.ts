import { STATS, type Category, type StatKey } from './engine'

/** Weekly streak tracks. A week counts when at least one matching achievement was logged in it. */
export const STREAK_TRACKS = {
  training: { label: 'Training', icon: '💪', categories: ['STRENGTH', 'FITNESS'] },
  learning: { label: 'Learning', icon: '📚', categories: ['LEARNING', 'CERTIFICATION'] },
  language: { label: 'Language', icon: '🗣️', categories: ['LANGUAGE'] },
  any: { label: 'Any quest', icon: '⭐', categories: null },
} as const satisfies Record<string, { label: string; icon: string; categories: readonly Category[] | null }>

export type StreakTrack = keyof typeof STREAK_TRACKS
export const STREAK_TRACK_IDS = Object.keys(STREAK_TRACKS) as StreakTrack[]

export type Streak = {
  /** Consecutive weeks up to this week (or last week, if this week has nothing yet). */
  current: number
  longest: number
  /** True when this week already counts. */
  thisWeek: boolean
}

type Dated = { date: string; category: Category }

/** Monday-based week number since 1970 for a YYYY-MM-DD date. */
export function weekIndex(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  const days = Math.floor(Date.UTC(y, m - 1, d) / 86400000)
  return Math.floor((days + 3) / 7)
}

export function trackMatches(track: StreakTrack, category: Category): boolean {
  const cats = STREAK_TRACKS[track].categories as readonly Category[] | null
  return cats === null || cats.includes(category)
}

function streakFromWeeks(weeks: Set<number>, today: string): Streak {
  const sorted = [...weeks].sort((a, b) => a - b)
  let longest = 0
  let run = 0
  for (let i = 0; i < sorted.length; i++) {
    run = i > 0 && sorted[i] === sorted[i - 1] + 1 ? run + 1 : 1
    longest = Math.max(longest, run)
  }
  const now = weekIndex(today)
  const thisWeek = weeks.has(now)
  let w = thisWeek ? now : now - 1
  let current = 0
  while (weeks.has(w)) {
    current++
    w--
  }
  return { current, longest, thisWeek }
}

export function computeStreak(achievements: readonly Dated[], track: StreakTrack, today: string): Streak {
  const weeks = new Set(achievements.filter((a) => trackMatches(track, a.category) && a.date <= today).map((a) => weekIndex(a.date)))
  return streakFromWeeks(weeks, today)
}

export function computeStreaks(achievements: readonly Dated[], today: string): Record<StreakTrack, Streak> {
  return Object.fromEntries(STREAK_TRACK_IDS.map((t) => [t, computeStreak(achievements, t, today)])) as Record<StreakTrack, Streak>
}

/** 0 = no flame, 1–3 = growing flames at 2, 4 and 12 weeks. */
export function flameLevel(weeks: number): 0 | 1 | 2 | 3 {
  return weeks >= 12 ? 3 : weeks >= 4 ? 2 : weeks >= 2 ? 1 : 0
}

/**
 * Longest run of consecutive weeks, and the first date on which a run reached `n` weeks.
 * Used by badges that reward long streaks.
 */
export function streakReachedOn(achievements: readonly Dated[], track: StreakTrack, n: number): string | null {
  const firstDateOfWeek = new Map<number, string>()
  for (const a of achievements) {
    if (!trackMatches(track, a.category)) continue
    const w = weekIndex(a.date)
    const prev = firstDateOfWeek.get(w)
    if (!prev || a.date < prev) firstDateOfWeek.set(w, a.date)
  }
  const weeks = [...firstDateOfWeek.keys()].sort((a, b) => a - b)
  let run = 0
  for (let i = 0; i < weeks.length; i++) {
    run = i > 0 && weeks[i] === weeks[i - 1] + 1 ? run + 1 : 1
    if (run >= n) return firstDateOfWeek.get(weeks[i])!
  }
  return null
}

/** Days without XP after which a trained stat is shown as rusty (when fatigue is on). */
export const FATIGUE_DAYS = 30

/** Stats that have XP but none earned in the last FATIGUE_DAYS days. Cosmetic only: no XP is lost. */
export function rustyStats(
  achievements: readonly { date: string; statXp: Record<StatKey, number> }[],
  today: string,
): StatKey[] {
  const cutoff = new Date(Date.parse(`${today}T00:00:00Z`) - FATIGUE_DAYS * 86400000).toISOString().slice(0, 10)
  return STATS.filter((s) => {
    const trained = achievements.filter((a) => (a.statXp[s] ?? 0) > 0)
    return trained.length > 0 && trained.every((a) => a.date < cutoff)
  })
}
