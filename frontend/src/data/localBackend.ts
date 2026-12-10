import { scoreAchievement } from '@shared/game/engine'
import { validateMeasurementInput } from '@shared/game/measurements'
import { questReward, validateQuestInput } from '@shared/game/quests'
import { DEFAULT_SETTINGS, normalizeSettings } from '@shared/game/settings'
import { validateAchievementInput } from '@shared/game/validation'
import { localToday, type Achievement, type GameBackend, type Measurement, type Quest, type Settings } from './types'

const KEYS = {
  achievements: 'levelup.achievements.v1',
  quests: 'levelup.quests.v1',
  measurements: 'levelup.measurements.v1',
  settings: 'levelup.settings.v1',
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value))
}

const list = <T,>(key: string): T[] => {
  const v = read<unknown>(key, [])
  return Array.isArray(v) ? (v as T[]) : []
}

function firstError(errors: Record<string, string>) {
  return new Error(Object.values(errors)[0])
}

/** Browser-only backend used when no Amplify backend is configured (local development). */
export const localBackend: GameBackend = {
  mode: 'local',

  async load() {
    return {
      achievements: list<Achievement>(KEYS.achievements),
      quests: list<Quest>(KEYS.quests),
      measurements: list<Measurement>(KEYS.measurements),
      settings: normalizeSettings(read(KEYS.settings, DEFAULT_SETTINGS)),
    }
  },

  async log(input) {
    const result = validateAchievementInput(input)
    if (!result.ok) throw firstError(result.errors)
    const v = result.value
    const achievement: Achievement = {
      id: crypto.randomUUID(),
      ...v,
      description: v.description ?? null,
      proofUrl: v.proofUrl ?? null,
      ...scoreAchievement(v.category, v.size),
      createdAt: new Date().toISOString(),
    }
    write(KEYS.achievements, [...list<Achievement>(KEYS.achievements), achievement])
    return achievement
  },

  async setVisibility(id, visibility) {
    write(KEYS.achievements, list<Achievement>(KEYS.achievements).map((a) => (a.id === id ? { ...a, visibility } : a)))
  },

  async remove(id) {
    write(KEYS.achievements, list<Achievement>(KEYS.achievements).filter((a) => a.id !== id))
  },

  async addMeasurement(input) {
    const result = validateMeasurementInput(input)
    if (!result.ok) throw firstError(result.errors)
    const m: Measurement = { id: crypto.randomUUID(), ...result.value, createdAt: new Date().toISOString() }
    write(KEYS.measurements, [...list<Measurement>(KEYS.measurements), m])
    return m
  },

  async removeMeasurement(id) {
    write(KEYS.measurements, list<Measurement>(KEYS.measurements).filter((m) => m.id !== id))
  },

  async createQuest(input) {
    const result = validateQuestInput(input)
    if (!result.ok) throw firstError(result.errors)
    const q: Quest = { id: crypto.randomUUID(), ...result.value, status: 'ACTIVE', progress: 0, createdAt: new Date().toISOString(), completedAt: null }
    write(KEYS.quests, [...list<Quest>(KEYS.quests), q])
    return q
  },

  async updateQuest(id, patch) {
    write(KEYS.quests, list<Quest>(KEYS.quests).map((q) => (q.id === id ? { ...q, ...patch } : q)))
  },

  async removeQuest(id) {
    write(KEYS.quests, list<Quest>(KEYS.quests).filter((q) => q.id !== id))
  },

  async completeQuest(id) {
    const quests = list<Quest>(KEYS.quests)
    const quest = quests.find((q) => q.id === id)
    if (!quest || quest.status !== 'ACTIVE') throw new Error('Quest is not active.')
    const today = localToday()
    const reward = questReward(quest, today)
    const now = new Date().toISOString()
    const achievement: Achievement = {
      id: crypto.randomUUID(),
      title: `Quest complete: ${quest.title}`,
      description: reward.onTime ? 'Finished on time: +50% bonus XP.' : 'Finished after the deadline.',
      category: quest.category,
      size: quest.size,
      date: today,
      proofUrl: null,
      visibility: quest.visibility,
      xp: reward.xp,
      statXp: reward.statXp,
      createdAt: now,
      questId: quest.id,
    }
    const done: Quest = { ...quest, status: 'COMPLETED', completedAt: now, progress: 100 }
    write(KEYS.quests, quests.map((q) => (q.id === id ? done : q)))
    write(KEYS.achievements, [...list<Achievement>(KEYS.achievements), achievement])
    return { achievement, quest: done }
  },

  async saveSettings(settings: Settings) {
    const s = normalizeSettings(settings)
    write(KEYS.settings, s)
    return s
  },
}
