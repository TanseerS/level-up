import { Amplify, type ResourcesConfig } from 'aws-amplify'
import { generateClient } from 'aws-amplify/api'
import { confirmSignIn, getCurrentUser, signIn, signOut } from 'aws-amplify/auth'
import { validateMeasurementInput } from '@shared/game/measurements'
import { validateQuestInput } from '@shared/game/quests'
import { normalizeSettings } from '@shared/game/settings'
import { localToday, type Achievement, type AchievementInput, type GameBackend, type GameData, type Measurement, type Quest, type Settings } from './types'

/** Loaded lazily (only when amplify_outputs.json exists) to keep the Amplify SDK out of the main bundle. */

const ACHIEVEMENT_FIELDS =
  'id title description category size date proofUrl visibility questId xp strXp vitXp intXp langXp rankXp createdAt'
const QUEST_FIELDS =
  'id title description category size targetDate status visibility measurementType startValue targetValue progress createdAt completedAt'
const MEASUREMENT_FIELDS = 'id type value date createdAt'
const SETTINGS_FIELDS = 'id heroModel fatigueEnabled publicMeasurements targetWeightKg targetBodyFat'

type AchievementRow = Omit<Achievement, 'statXp'> & {
  strXp: number
  vitXp: number
  intXp: number
  langXp: number
  rankXp: number
}

function toAchievement(r: AchievementRow): Achievement {
  return {
    id: r.id,
    title: r.title,
    description: r.description ?? null,
    category: r.category,
    size: r.size,
    date: r.date,
    proofUrl: r.proofUrl ?? null,
    visibility: r.visibility,
    xp: r.xp,
    statXp: { STR: r.strXp, VIT: r.vitXp, INT: r.intXp, LANG: r.langXp, RANK: r.rankXp },
    createdAt: r.createdAt,
    questId: r.questId ?? null,
  }
}

function toQuest(r: Quest): Quest {
  return { ...r, description: r.description ?? null, measurementType: r.measurementType ?? null, startValue: r.startValue ?? null, targetValue: r.targetValue ?? null, completedAt: r.completedAt ?? null }
}

type GraphQLErrorLike = { errors?: { message?: string }[]; message?: string }

function toError(e: unknown): Error {
  const err = e as GraphQLErrorLike
  const msg = err?.errors?.[0]?.message ?? err?.message ?? 'Request failed'
  return new Error(msg.replace(/^Invalid achievement: /, ''))
}

function parseJson<T>(value: unknown): T {
  return (typeof value === 'string' ? JSON.parse(value) : value) as T
}

export type OwnerAuth = {
  currentUser(): Promise<string | null>
  /** Returns 'NEW_PASSWORD_REQUIRED' on first login with the temporary password. */
  signIn(email: string, password: string): Promise<'DONE' | 'NEW_PASSWORD_REQUIRED'>
  confirmNewPassword(password: string): Promise<void>
  signOut(): Promise<void>
}

export function createCloud(outputs: ResourcesConfig | Record<string, unknown>): { backend: GameBackend; auth: OwnerAuth } {
  Amplify.configure(outputs as ResourcesConfig)
  const client = generateClient()

  async function gql<T>(query: string, variables: Record<string, unknown>, authMode: 'userPool' | 'identityPool'): Promise<T> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res = (await client.graphql({ query, variables: variables as any, authMode })) as { data: T }
      return res.data
    } catch (e) {
      throw toError(e)
    }
  }

  async function listAll<T>(name: string, fields: string): Promise<T[]> {
    const rows: T[] = []
    let nextToken: string | null = null
    do {
      const data: Record<string, { items: T[]; nextToken: string | null }> = await gql(
        `query List($nextToken: String) { ${name}(limit: 1000, nextToken: $nextToken) { items { ${fields} } nextToken } }`,
        { nextToken },
        'userPool',
      )
      rows.push(...data[name].items)
      nextToken = data[name].nextToken
    } while (nextToken)
    return rows
  }

  const backend: GameBackend = {
    mode: 'cloud',

    async load(asOwner): Promise<GameData> {
      if (!asOwner) {
        const data = await gql<{ publicProfile: unknown }>('query Public { publicProfile }', {}, 'identityPool')
        return parseJson<GameData>(data.publicProfile)
      }
      const [achievements, quests, measurements, settings] = await Promise.all([
        listAll<AchievementRow>('listAchievements', ACHIEVEMENT_FIELDS),
        listAll<Quest>('listQuests', QUEST_FIELDS),
        listAll<Measurement>('listMeasurements', MEASUREMENT_FIELDS),
        gql<{ getSettings: Record<string, unknown> | null }>(`query S { getSettings(id: "owner") { ${SETTINGS_FIELDS} } }`, {}, 'userPool'),
      ])
      return {
        achievements: achievements.map(toAchievement),
        quests: quests.map(toQuest),
        measurements,
        settings: normalizeSettings(settings.getSettings as Partial<Record<keyof Settings, unknown>> | null),
      }
    },

    async log(input: AchievementInput) {
      const data = await gql<{ logAchievement: AchievementRow }>(
        `mutation Log($title: String!, $description: String, $category: Category!, $size: Size!, $date: AWSDate!, $proofUrl: String, $visibility: Visibility!) {
          logAchievement(title: $title, description: $description, category: $category, size: $size, date: $date, proofUrl: $proofUrl, visibility: $visibility) { ${ACHIEVEMENT_FIELDS} }
        }`,
        { ...input },
        'userPool',
      )
      return toAchievement(data.logAchievement)
    },

    async setVisibility(id, visibility) {
      await gql(
        `mutation SetVisibility($input: UpdateAchievementInput!) { updateAchievement(input: $input) { id visibility } }`,
        { input: { id, visibility } },
        'userPool',
      )
    },

    async remove(id) {
      await gql(`mutation Remove($input: DeleteAchievementInput!) { deleteAchievement(input: $input) { id } }`, { input: { id } }, 'userPool')
    },

    async addMeasurement(input) {
      const result = validateMeasurementInput(input)
      if (!result.ok) throw new Error(Object.values(result.errors)[0])
      const data = await gql<{ createMeasurement: Measurement }>(
        `mutation AddMeasurement($input: CreateMeasurementInput!) { createMeasurement(input: $input) { ${MEASUREMENT_FIELDS} } }`,
        { input: result.value },
        'userPool',
      )
      return data.createMeasurement
    },

    async removeMeasurement(id) {
      await gql(`mutation RemoveMeasurement($input: DeleteMeasurementInput!) { deleteMeasurement(input: $input) { id } }`, { input: { id } }, 'userPool')
    },

    async createQuest(input) {
      const result = validateQuestInput(input)
      if (!result.ok) throw new Error(Object.values(result.errors)[0])
      const data = await gql<{ createQuest: Quest }>(
        `mutation CreateQuest($input: CreateQuestInput!) { createQuest(input: $input) { ${QUEST_FIELDS} } }`,
        { input: { ...result.value, status: 'ACTIVE', progress: 0 } },
        'userPool',
      )
      return toQuest(data.createQuest)
    },

    async updateQuest(id, patch) {
      await gql(`mutation UpdateQuest($input: UpdateQuestInput!) { updateQuest(input: $input) { id } }`, { input: { id, ...patch } }, 'userPool')
    },

    async removeQuest(id) {
      await gql(`mutation RemoveQuest($input: DeleteQuestInput!) { deleteQuest(input: $input) { id } }`, { input: { id } }, 'userPool')
    },

    async completeQuest(id) {
      const data = await gql<{ completeQuest: unknown }>(
        'mutation Complete($id: ID!, $completedOn: AWSDate!) { completeQuest(id: $id, completedOn: $completedOn) }',
        { id, completedOn: localToday() },
        'userPool',
      )
      return parseJson<{ achievement: Achievement; quest: Quest }>(data.completeQuest)
    },

    async saveSettings(settings) {
      const s = normalizeSettings(settings)
      const input = { id: 'owner', ...s }
      try {
        await gql(`mutation U($input: UpdateSettingsInput!) { updateSettings(input: $input) { id } }`, { input }, 'userPool')
      } catch {
        // First save: the record doesn't exist yet.
        await gql(`mutation C($input: CreateSettingsInput!) { createSettings(input: $input) { id } }`, { input }, 'userPool')
      }
      return s
    },
  }

  const auth: OwnerAuth = {
    async currentUser() {
      try {
        const u = await getCurrentUser()
        return u.signInDetails?.loginId ?? u.username
      } catch {
        return null
      }
    },
    async signIn(email, password) {
      const res = await signIn({ username: email.trim(), password })
      if (res.isSignedIn) return 'DONE'
      if (res.nextStep.signInStep === 'CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED') return 'NEW_PASSWORD_REQUIRED'
      throw new Error(`Unsupported sign-in step: ${res.nextStep.signInStep}`)
    },
    async confirmNewPassword(password) {
      const res = await confirmSignIn({ challengeResponse: password })
      if (!res.isSignedIn) throw new Error(`Unsupported sign-in step: ${res.nextStep.signInStep}`)
    },
    async signOut() {
      await signOut()
    },
  }

  return { backend, auth }
}
