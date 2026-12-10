import { useCallback, useEffect, useMemo, useState } from 'react'
import { computeProfile, diffProfiles, type ProfileDiff } from '@shared/game/engine'
import { newGear, type GearId } from '@shared/game/gear'
import { worldTier, type WorldTier } from '@shared/game/world'
import { computeBadges, newBadges, type BadgeId } from '@shared/game/badges'
import { questProgress } from '@shared/game/quests'
import { computeStreaks, rustyStats } from '@shared/game/streaks'
import { combineGrowth, isPersonalRecord, measuredGrowth } from '@shared/game/measurements'
import { DEFAULT_SETTINGS } from '@shared/game/settings'
import { sortNewestFirst } from '@shared/game/types'
import type {
  Achievement,
  AchievementInput,
  GameBackend,
  GameData,
  Measurement,
  MeasurementInput,
  Quest,
  QuestInput,
  Settings,
} from '../data/types'
import { localToday } from '../data/types'

export type LogResult = {
  achievement: Achievement
  diff: ProfileDiff
  gear: GearId[]
  /** Set when a promotion upgraded the hero's world. */
  world: WorldTier | null
  /** Badges earned by this achievement. */
  badges: BadgeId[]
}

const EMPTY: GameData = { achievements: [], quests: [], measurements: [], settings: DEFAULT_SETTINGS }

/** Loads the game data from the backend and derives the hero profile from it. */
export function useGame(backend: GameBackend | null, isOwner: boolean) {
  const [data, setData] = useState<GameData>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!backend) return
    setLoading(true)
    setError(null)
    try {
      const d = await backend.load(isOwner)
      setData({ ...d, achievements: sortNewestFirst(d.achievements) })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the adventure log.')
    } finally {
      setLoading(false)
    }
  }, [backend, isOwner])

  useEffect(() => {
    void reload()
  }, [reload])

  const profile = useMemo(() => computeProfile(data.achievements), [data.achievements])

  /** Stat-driven growth blended with real measurements (server-derived for visitors). */
  const growth = useMemo(() => {
    const measured = data.derived?.measuredGrowth ?? measuredGrowth(data.measurements, data.settings)
    return combineGrowth(profile.growth, measured)
  }, [profile, data.derived, data.measurements, data.settings])

  const badges = useMemo(() => data.derived?.badges ?? computeBadges(data), [data])
  const streaks = useMemo(() => computeStreaks(data.achievements, localToday()), [data.achievements])
  const rusty = useMemo(
    () => (data.settings.fatigueEnabled ? rustyStats(data.achievements, localToday()) : []),
    [data.achievements, data.settings.fatigueEnabled],
  )
  /** 0–1 progress per quest (server-derived for visitors, who can't see private numbers). */
  const progressOf = useCallback(
    (q: Quest) => data.derived?.questProgress[q.id] ?? questProgress(q, data.measurements),
    [data.derived, data.measurements],
  )

  const require = () => {
    if (!backend) throw new Error('Backend not ready')
    return backend
  }

  /** Apply new achievements and report what changed (level, stats, gear). */
  const withAchievement = useCallback(
    (achievement: Achievement, update: (d: GameData) => GameData = (d) => d): LogResult => {
      const before = computeProfile(data.achievements)
      const nextData = update({ ...data, achievements: sortNewestFirst([...data.achievements, achievement]) })
      setData((d) => update({ ...d, achievements: sortNewestFirst([...d.achievements, achievement]) }))
      const after = computeProfile(nextData.achievements)
      const tier = worldTier(after)
      return {
        achievement,
        diff: diffProfiles(before, after),
        gear: newGear(before, after),
        world: tier > worldTier(before) ? tier : null,
        badges: newBadges(computeBadges(data), computeBadges(nextData)),
      }
    },
    [data],
  )

  const log = useCallback(
    async (input: AchievementInput) => withAchievement(await require().log(input)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [backend, withAchievement],
  )

  const setVisibility = useCallback(
    async (id: string, visibility: Achievement['visibility']) => {
      await require().setVisibility(id, visibility)
      setData((d) => ({ ...d, achievements: d.achievements.map((a) => (a.id === id ? { ...a, visibility } : a)) }))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [backend],
  )

  const remove = useCallback(
    async (id: string) => {
      await require().remove(id)
      setData((d) => ({ ...d, achievements: d.achievements.filter((a) => a.id !== id) }))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [backend],
  )

  const addMeasurement = useCallback(
    async (input: MeasurementInput): Promise<{ measurement: Measurement; pr: boolean; badges: BadgeId[] }> => {
      const m = await require().addMeasurement(input)
      const all = [...data.measurements, m]
      setData((d) => ({ ...d, measurements: [...d.measurements, m] }))
      return { measurement: m, pr: isPersonalRecord(all, m), badges: newBadges(computeBadges(data), computeBadges({ ...data, measurements: all })) }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [backend, data],
  )

  const removeMeasurement = useCallback(
    async (id: string) => {
      await require().removeMeasurement(id)
      setData((d) => ({ ...d, measurements: d.measurements.filter((m) => m.id !== id) }))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [backend],
  )

  const createQuest = useCallback(
    async (input: QuestInput) => {
      const q = await require().createQuest(input)
      setData((d) => ({ ...d, quests: [...d.quests, q] }))
      return q
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [backend],
  )

  const updateQuest = useCallback(
    async (id: string, patch: Partial<Pick<Quest, 'progress' | 'status'>>) => {
      await require().updateQuest(id, patch)
      setData((d) => ({ ...d, quests: d.quests.map((q) => (q.id === id ? { ...q, ...patch } : q)) }))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [backend],
  )

  const removeQuest = useCallback(
    async (id: string) => {
      await require().removeQuest(id)
      setData((d) => ({ ...d, quests: d.quests.filter((q) => q.id !== id) }))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [backend],
  )

  const completeQuest = useCallback(
    async (id: string): Promise<LogResult> => {
      const { achievement, quest } = await require().completeQuest(id)
      return withAchievement(achievement, (d) => ({ ...d, quests: d.quests.map((q) => (q.id === id ? quest : q)) }))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [backend, withAchievement],
  )

  const saveSettings = useCallback(
    async (settings: Settings) => {
      const saved = await require().saveSettings(settings)
      setData((d) => ({ ...d, settings: saved }))
      return saved
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [backend],
  )

  return {
    data,
    achievements: data.achievements,
    profile,
    growth,
    badges,
    streaks,
    rusty,
    progressOf,
    loading,
    error,
    reload,
    log,
    setVisibility,
    remove,
    addMeasurement,
    removeMeasurement,
    createQuest,
    updateQuest,
    removeQuest,
    completeQuest,
    saveSettings,
  }
}
