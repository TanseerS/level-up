import { randomUUID } from 'node:crypto'
import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb'
import { scoreAchievement } from '../../../shared/game/engine'
import { validateAchievementInput } from '../../../shared/game/validation'
import type { Schema } from '../../data/resource'

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}))
const TABLE = process.env.ACHIEVEMENT_TABLE

/** Validates the achievement, computes XP server-side and stores it. */
export const handler: Schema['logAchievement']['functionHandler'] = async (event) => {
  if (!TABLE) throw new Error('ACHIEVEMENT_TABLE is not configured')

  const result = validateAchievementInput(event.arguments as Record<string, unknown>)
  if (!result.ok) throw new Error(`Invalid achievement: ${Object.values(result.errors).join(' ')}`)
  const input = result.value

  const { xp, statXp } = scoreAchievement(input.category, input.size)
  const now = new Date().toISOString()
  const item = {
    id: randomUUID(),
    __typename: 'Achievement',
    title: input.title,
    description: input.description ?? null,
    category: input.category,
    size: input.size,
    date: input.date,
    proofUrl: input.proofUrl ?? null,
    visibility: input.visibility,
    xp,
    strXp: statXp.STR,
    vitXp: statXp.VIT,
    intXp: statXp.INT,
    langXp: statXp.LANG,
    rankXp: statXp.RANK,
    createdAt: now,
    updatedAt: now,
  }

  await db.send(new PutCommand({ TableName: TABLE, Item: item, ConditionExpression: 'attribute_not_exists(id)' }))
  return item
}
