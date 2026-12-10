/**
 * Level Up game engine: pure, framework-free rules shared by the browser and the Lambda backend.
 * Turns real-life achievements into XP, stat levels, an overall level and a title.
 */

export const STATS = ['STR', 'VIT', 'INT', 'LANG', 'RANK'] as const
export type StatKey = (typeof STATS)[number]

export const CATEGORIES = ['STRENGTH', 'FITNESS', 'LEARNING', 'CERTIFICATION', 'LANGUAGE', 'PROMOTION'] as const
export type Category = (typeof CATEGORIES)[number]

export const SIZES = ['SMALL', 'MEDIUM', 'LARGE', 'EPIC'] as const
export type Size = (typeof SIZES)[number]

export const VISIBILITIES = ['PUBLIC', 'SECRET'] as const
export type Visibility = (typeof VISIBILITIES)[number]

export const SIZE_XP: Record<Size, number> = {
  SMALL: 10,
  MEDIUM: 50,
  LARGE: 200,
  EPIC: 1000,
}

type CategoryInfo = {
  label: string
  icon: string
  hint: string
  defaultSize: Size
  /** How the achievement's XP is split across stats. Weights sum to 1; the first entry is the primary stat. */
  split: [StatKey, number][]
}

export const CATEGORY_INFO: Record<Category, CategoryInfo> = {
  STRENGTH: {
    label: 'Strength',
    icon: '💪',
    hint: 'Muscle gained, new PR, harder workout',
    defaultSize: 'MEDIUM',
    split: [['STR', 0.8], ['VIT', 0.2]],
  },
  FITNESS: {
    label: 'Fitness',
    icon: '🏃',
    hint: 'Weight lost, cardio milestone, healthy streak',
    defaultSize: 'MEDIUM',
    split: [['VIT', 0.8], ['STR', 0.2]],
  },
  LEARNING: {
    label: 'Learning',
    icon: '📚',
    hint: 'Learned a new skill, finished a course or book',
    defaultSize: 'MEDIUM',
    split: [['INT', 1]],
  },
  CERTIFICATION: {
    label: 'Certification',
    icon: '📜',
    hint: 'Passed an exam or earned a certificate',
    defaultSize: 'LARGE',
    split: [['INT', 0.7], ['RANK', 0.3]],
  },
  LANGUAGE: {
    label: 'Language',
    icon: '🗣️',
    hint: 'New language level, streak or conversation',
    defaultSize: 'MEDIUM',
    split: [['LANG', 0.8], ['INT', 0.2]],
  },
  PROMOTION: {
    label: 'Promotion',
    icon: '👑',
    hint: 'Promotion, new role or big career win',
    defaultSize: 'EPIC',
    split: [['RANK', 1]],
  },
}

export const STAT_INFO: Record<StatKey, { label: string; description: string }> = {
  STR: { label: 'Strength', description: 'Muscle and raw power' },
  VIT: { label: 'Vitality', description: 'Fitness, leanness and stamina' },
  INT: { label: 'Intellect', description: 'Skills and certifications' },
  LANG: { label: 'Tongues', description: 'Languages mastered' },
  RANK: { label: 'Renown', description: 'Career rank and recognition' },
}

export type StatXp = Record<StatKey, number>

export function emptyStatXp(): StatXp {
  return { STR: 0, VIT: 0, INT: 0, LANG: 0, RANK: 0 }
}

export function isCategory(v: unknown): v is Category {
  return typeof v === 'string' && (CATEGORIES as readonly string[]).includes(v)
}

export function isSize(v: unknown): v is Size {
  return typeof v === 'string' && (SIZES as readonly string[]).includes(v)
}

export function isVisibility(v: unknown): v is Visibility {
  return typeof v === 'string' && (VISIBILITIES as readonly string[]).includes(v)
}

/**
 * XP awarded for an achievement and how it splits across stats (integers that sum to the total).
 * `multiplier` is used for quest bonuses.
 */
export function scoreAchievement(category: Category, size: Size, multiplier = 1): { xp: number; statXp: StatXp } {
  const xp = Math.round(SIZE_XP[size] * multiplier)
  const statXp = emptyStatXp()
  const split = CATEGORY_INFO[category].split
  let assigned = 0
  for (const [stat, weight] of split) {
    const part = Math.floor(xp * weight)
    statXp[stat] += part
    assigned += part
  }
  statXp[split[0][0]] += xp - assigned
  return { xp, statXp }
}

export type Curve = { base: number; exponent: number }

/** Overall hero level: 100 XP for level 2, then each level costs more. */
export const OVERALL_CURVE: Curve = { base: 100, exponent: 1.5 }
/** Individual stat levels level faster than the hero. */
export const STAT_CURVE: Curve = { base: 50, exponent: 1.5 }

export const MAX_LEVEL = 99

/** XP needed to go from `level` to `level + 1`. */
export function xpToNext(level: number, curve: Curve): number {
  return Math.round(curve.base * Math.pow(level, curve.exponent))
}

/** Total XP needed to reach `level` from level 1. */
export function totalXpForLevel(level: number, curve: Curve): number {
  let total = 0
  for (let l = 1; l < level; l++) total += xpToNext(l, curve)
  return total
}

export type LevelInfo = {
  level: number
  xpIntoLevel: number
  xpForNext: number
  /** 0–1 progress toward the next level. */
  progress: number
}

export function levelFromXp(xp: number, curve: Curve): LevelInfo {
  let level = 1
  let remaining = Math.max(0, Math.floor(xp))
  while (level < MAX_LEVEL) {
    const need = xpToNext(level, curve)
    if (remaining < need) break
    remaining -= need
    level++
  }
  const xpForNext = level >= MAX_LEVEL ? 0 : xpToNext(level, curve)
  return {
    level,
    xpIntoLevel: remaining,
    xpForNext,
    progress: xpForNext === 0 ? 1 : remaining / xpForNext,
  }
}

const TITLES: [number, string][] = [
  [1, 'Wandering Squire'],
  [3, 'Novice Adventurer'],
  [5, 'Squire-at-Arms'],
  [8, 'Knight Errant'],
  [12, 'Knight'],
  [16, 'Knight Captain'],
  [20, 'Commander'],
  [25, 'Champion'],
  [32, 'Paladin Lord'],
  [40, 'Living Legend'],
]

export function titleForLevel(level: number): string {
  let title = TITLES[0][1]
  for (const [min, name] of TITLES) if (level >= min) title = name
  return title
}

/** Next title milestone, if any. */
export function nextTitle(level: number): { level: number; title: string } | null {
  const next = TITLES.find(([min]) => min > level)
  return next ? { level: next[0], title: next[1] } : null
}

/** Minimal shape the engine needs from a stored achievement. */
export type ScoredAchievement = {
  category: Category
  xp: number
  statXp: StatXp
}

export type HeroGrowth = {
  /** 0 → skinny, 1 → fully muscular. Driven by STR. */
  muscle: number
  /** 0 → soft/unfit, 1 → lean and fit. Driven by VIT. */
  lean: number
  /** 0 → slouched weakling, 1 → proud hero stance. Driven by overall level. */
  posture: number
}

export type Profile = {
  totalXp: number
  overall: LevelInfo
  title: string
  stats: Record<StatKey, LevelInfo & { xp: number }>
  counts: Record<Category, number>
  growth: HeroGrowth
}

/** Level at which a growth value reaches its maximum. */
const GROWTH_MAX_STAT_LEVEL = 20
const POSTURE_MAX_LEVEL = 16

function growthFromLevel(level: number, maxLevel: number): number {
  const t = Math.min(1, Math.max(0, (level - 1) / (maxLevel - 1)))
  // Ease-out so early progress is visible quickly.
  return 1 - Math.pow(1 - t, 2)
}

export function computeProfile(achievements: readonly ScoredAchievement[]): Profile {
  const statXp = emptyStatXp()
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>
  let totalXp = 0

  for (const a of achievements) {
    totalXp += a.xp
    counts[a.category]++
    for (const s of STATS) statXp[s] += a.statXp[s] ?? 0
  }

  const overall = levelFromXp(totalXp, OVERALL_CURVE)
  const stats = Object.fromEntries(
    STATS.map((s) => [s, { xp: statXp[s], ...levelFromXp(statXp[s], STAT_CURVE) }]),
  ) as Profile['stats']

  return {
    totalXp,
    overall,
    title: titleForLevel(overall.level),
    stats,
    counts,
    growth: {
      muscle: growthFromLevel(stats.STR.level, GROWTH_MAX_STAT_LEVEL),
      lean: growthFromLevel(stats.VIT.level, GROWTH_MAX_STAT_LEVEL),
      posture: growthFromLevel(overall.level, POSTURE_MAX_LEVEL),
    },
  }
}

export type ProfileDiff = {
  levelUp: { from: number; to: number; title: string; titleChanged: boolean } | null
  statUps: { stat: StatKey; from: number; to: number }[]
}

/** What changed between two profiles: used to trigger level-up celebrations. */
export function diffProfiles(before: Profile, after: Profile): ProfileDiff {
  const levelUp =
    after.overall.level > before.overall.level
      ? {
          from: before.overall.level,
          to: after.overall.level,
          title: after.title,
          titleChanged: after.title !== before.title,
        }
      : null
  const statUps = STATS.filter((s) => after.stats[s].level > before.stats[s].level).map((s) => ({
    stat: s,
    from: before.stats[s].level,
    to: after.stats[s].level,
  }))
  return { levelUp, statUps }
}
