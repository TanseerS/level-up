import { computeBadges } from './badges'
import { measuredGrowth } from './measurements'
import { questProgress } from './quests'
import type { GameData } from './types'

/**
 * What visitors are allowed to see. Secret achievements/quests keep their XP and dates but lose
 * their details; measurements are hidden unless the owner made them public, but the growth they
 * cause is still sent so the hero looks right.
 */
export function toPublicProfile(data: GameData): GameData {
  const { settings } = data
  return {
    achievements: data.achievements.map((a) =>
      a.visibility === 'SECRET'
        ? { ...a, title: 'Secret quest', description: null, proofUrl: null, redacted: true }
        : { ...a, redacted: false },
    ),
    quests: data.quests
      .filter((q) => q.status !== 'ABANDONED')
      .map((q) =>
        q.visibility === 'SECRET'
          ? { ...q, title: 'Secret quest', description: null, startValue: null, targetValue: null, redacted: true }
          : settings.publicMeasurements
            ? { ...q, redacted: false }
            : { ...q, startValue: null, targetValue: null, redacted: false },
      ),
    measurements: settings.publicMeasurements ? data.measurements : [],
    settings: settings.publicMeasurements ? settings : { ...settings, targetWeightKg: null, targetBodyFat: null },
    derived: {
      measuredGrowth: measuredGrowth(data.measurements, settings),
      badges: computeBadges(data),
      questProgress: Object.fromEntries(data.quests.map((q) => [q.id, questProgress(q, data.measurements)])),
    },
  }
}
