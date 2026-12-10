import { scoreAchievement } from '@shared/game/engine'
import { validateAchievementInput } from '@shared/game/validation'
import type { Achievement, GameBackend } from './types'

const KEY = 'levelup.achievements.v1'

function read(): Achievement[] {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

function write(list: Achievement[]) {
  localStorage.setItem(KEY, JSON.stringify(list))
}

/** Browser-only backend used when no Amplify backend is configured (local development). */
export const localBackend: GameBackend = {
  mode: 'local',

  async list() {
    return read()
  },

  async log(input) {
    const result = validateAchievementInput(input)
    if (!result.ok) throw new Error(Object.values(result.errors)[0])
    const v = result.value
    const achievement: Achievement = {
      id: crypto.randomUUID(),
      ...v,
      description: v.description ?? null,
      proofUrl: v.proofUrl ?? null,
      ...scoreAchievement(v.category, v.size),
      createdAt: new Date().toISOString(),
    }
    write([...read(), achievement])
    return achievement
  },

  async setVisibility(id, visibility) {
    write(read().map((a) => (a.id === id ? { ...a, visibility } : a)))
  },

  async remove(id) {
    write(read().filter((a) => a.id !== id))
  },
}
