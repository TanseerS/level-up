import { computeProfile, STATS, type Category, type StatKey } from './engine'
import { computeBadges, type BadgeId } from './badges'
import { isPersonalRecord, series } from './measurements'
import { weekIndex } from './streaks'
import type { GameData } from './types'

export type YearReview = {
  year: number
  achievements: number
  xp: number
  levelStart: number
  levelEnd: number
  titleEnd: string
  counts: Record<Category, number>
  /** Titles of public certifications and promotions earned this year. */
  certifications: string[]
  promotions: string[]
  topStat: StatKey | null
  /** Change in body weight (kg) across the year's weigh-ins, when measurements are visible. */
  weightChange: number | null
  personalRecords: number
  questsCompleted: number
  badges: BadgeId[]
  /** Month (1–12) with the most XP. */
  bestMonth: number | null
  /** Longest run of consecutive active weeks within the year. */
  longestStreak: number
}

/** Years that have at least one achievement, newest first. */
export function reviewYears(data: Pick<GameData, 'achievements'>): number[] {
  return [...new Set(data.achievements.map((a) => Number(a.date.slice(0, 4))))].sort((a, b) => b - a)
}

export function yearReview(data: GameData, year: number): YearReview {
  const y = String(year)
  const before = data.achievements.filter((a) => a.date.slice(0, 4) < y)
  const during = data.achievements.filter((a) => a.date.slice(0, 4) === y)
  const start = computeProfile(before)
  const end = computeProfile([...before, ...during])
  const yearOnly = computeProfile(during)

  const topStat = during.length ? STATS.reduce((best, s) => (yearOnly.stats[s].xp > yearOnly.stats[best].xp ? s : best), STATS[0]) : null

  const monthXp = new Array<number>(12).fill(0)
  for (const a of during) monthXp[Number(a.date.slice(5, 7)) - 1] += a.xp
  const bestXp = Math.max(...monthXp)
  const bestMonth = bestXp > 0 ? monthXp.indexOf(bestXp) + 1 : null

  const weeks = [...new Set(during.map((a) => weekIndex(a.date)))].sort((a, b) => a - b)
  let longestStreak = 0
  let run = 0
  weeks.forEach((w, i) => {
    run = i > 0 && w === weeks[i - 1] + 1 ? run + 1 : 1
    longestStreak = Math.max(longestStreak, run)
  })

  const weight = series(data.measurements, 'WEIGHT').filter((m) => m.date.startsWith(y))
  const weightChange = weight.length >= 2 ? Math.round((weight[weight.length - 1].value - weight[0].value) * 10) / 10 : null
  const personalRecords = data.measurements.filter((m) => m.date.startsWith(y) && isPersonalRecord(data.measurements, m)).length

  const publicTitles = (c: Category) => during.filter((a) => a.category === c && !a.redacted).map((a) => a.title)
  const badges = (data.derived?.badges ?? computeBadges(data)).filter((b) => b.earnedAt.startsWith(y)).map((b) => b.id)

  return {
    year,
    achievements: during.length,
    xp: yearOnly.totalXp,
    levelStart: start.overall.level,
    levelEnd: end.overall.level,
    titleEnd: end.title,
    counts: yearOnly.counts,
    certifications: publicTitles('CERTIFICATION'),
    promotions: publicTitles('PROMOTION'),
    topStat,
    weightChange,
    personalRecords,
    questsCompleted: data.quests.filter((q) => q.status === 'COMPLETED' && q.completedAt?.startsWith(y)).length,
    badges,
    bestMonth,
    longestStreak,
  }
}
