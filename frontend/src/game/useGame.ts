import { useCallback, useEffect, useMemo, useState } from 'react'
import { computeProfile, diffProfiles, type ProfileDiff } from '@shared/game/engine'
import { newGear, type GearId } from '@shared/game/gear'
import { sortNewestFirst, type Achievement, type AchievementInput, type GameBackend } from '../data/types'

export type LogResult = { achievement: Achievement; diff: ProfileDiff; gear: GearId[] }

/** Loads achievements from the backend and derives the hero profile from them. */
export function useGame(backend: GameBackend | null, isOwner: boolean) {
  const [achievements, setAchievements] = useState<Achievement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!backend) return
    setLoading(true)
    setError(null)
    try {
      setAchievements(sortNewestFirst(await backend.list(isOwner)))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the adventure log.')
    } finally {
      setLoading(false)
    }
  }, [backend, isOwner])

  useEffect(() => {
    void reload()
  }, [reload])

  const profile = useMemo(() => computeProfile(achievements), [achievements])

  const log = useCallback(
    async (input: AchievementInput): Promise<LogResult> => {
      if (!backend) throw new Error('Backend not ready')
      const achievement = await backend.log(input)
      const next = sortNewestFirst([...achievements, achievement])
      setAchievements(next)
      const after = computeProfile(next)
      return { achievement, diff: diffProfiles(profile, after), gear: newGear(profile, after) }
    },
    [backend, achievements, profile],
  )

  const setVisibility = useCallback(
    async (id: string, visibility: Achievement['visibility']) => {
      if (!backend) return
      await backend.setVisibility(id, visibility)
      setAchievements((list) => list.map((a) => (a.id === id ? { ...a, visibility } : a)))
    },
    [backend],
  )

  const remove = useCallback(
    async (id: string) => {
      if (!backend) return
      await backend.remove(id)
      setAchievements((list) => list.filter((a) => a.id !== id))
    },
    [backend],
  )

  return { achievements, profile, loading, error, reload, log, setVisibility, remove }
}
