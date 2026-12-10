import { randomUUID } from 'node:crypto'
import { PutCommand } from '@aws-sdk/lib-dynamodb'
import { scoreAchievement } from '../../../shared/game/engine'
import type { Achievement } from '../../../shared/game/types'
import { validateAchievementInput } from '../../../shared/game/validation'
import type { Schema } from '../../data/resource'
import { achievementItem, db, table } from '../shared/tables'

/** Validates the achievement, computes XP server-side and stores it. */
export const handler: Schema['logAchievement']['functionHandler'] = async (event) => {
  const result = validateAchievementInput(event.arguments as Record<string, unknown>)
  if (!result.ok) throw new Error(`Invalid achievement: ${Object.values(result.errors).join(' ')}`)
  const input = result.value

  const now = new Date().toISOString()
  const achievement: Achievement = {
    id: randomUUID(),
    title: input.title,
    description: input.description ?? null,
    category: input.category,
    size: input.size,
    date: input.date,
    proofUrl: input.proofUrl ?? null,
    visibility: input.visibility,
    ...scoreAchievement(input.category, input.size),
    createdAt: now,
    questId: null,
  }
  const item = achievementItem(achievement, now)
  await db.send(new PutCommand({ TableName: table('ACHIEVEMENT_TABLE'), Item: item, ConditionExpression: 'attribute_not_exists(id)' }))
  return item as unknown as Schema['logAchievement']['returnType']
}
