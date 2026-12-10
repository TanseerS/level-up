import { Amplify, type ResourcesConfig } from 'aws-amplify'
import { generateClient } from 'aws-amplify/api'
import { confirmSignIn, getCurrentUser, signIn, signOut } from 'aws-amplify/auth'
import type { Category, Size, Visibility } from '@shared/game/engine'
import type { Achievement, AchievementInput, GameBackend } from './types'

/** Loaded lazily (only when amplify_outputs.json exists) to keep the Amplify SDK out of the main bundle. */

const FIELDS = 'id title description category size date proofUrl visibility xp strXp vitXp intXp langXp rankXp createdAt'

type Row = {
  id: string
  title: string
  description: string | null
  category: Category
  size: Size
  date: string
  proofUrl: string | null
  visibility: Visibility
  xp: number
  strXp: number
  vitXp: number
  intXp: number
  langXp: number
  rankXp: number
  createdAt: string
  redacted?: boolean
}

function toAchievement(r: Row): Achievement {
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
    redacted: r.redacted ?? false,
  }
}

type GraphQLErrorLike = { errors?: { message?: string }[]; message?: string }

function toError(e: unknown): Error {
  const err = e as GraphQLErrorLike
  const msg = err?.errors?.[0]?.message ?? err?.message ?? 'Request failed'
  return new Error(msg.replace(/^Invalid achievement: /, ''))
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

  const backend: GameBackend = {
    mode: 'cloud',

    async list(asOwner) {
      if (!asOwner) {
        const data = await gql<{ getProfile: (Row | null)[] }>(
          `query GetProfile { getProfile { ${FIELDS} redacted } }`,
          {},
          'identityPool',
        )
        return data.getProfile.filter((r): r is Row => r !== null).map(toAchievement)
      }
      const rows: Row[] = []
      let nextToken: string | null = null
      do {
        const data: { listAchievements: { items: Row[]; nextToken: string | null } } = await gql(
          `query List($nextToken: String) { listAchievements(limit: 1000, nextToken: $nextToken) { items { ${FIELDS} } nextToken } }`,
          { nextToken },
          'userPool',
        )
        rows.push(...data.listAchievements.items)
        nextToken = data.listAchievements.nextToken
      } while (nextToken)
      return rows.map(toAchievement)
    },

    async log(input: AchievementInput) {
      const data = await gql<{ logAchievement: Row }>(
        `mutation Log($title: String!, $description: String, $category: Category!, $size: Size!, $date: AWSDate!, $proofUrl: String, $visibility: Visibility!) {
          logAchievement(title: $title, description: $description, category: $category, size: $size, date: $date, proofUrl: $proofUrl, visibility: $visibility) { ${FIELDS} }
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
