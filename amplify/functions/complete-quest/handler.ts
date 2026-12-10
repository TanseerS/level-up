import { randomUUID } from 'node:crypto'
import { GetCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb'
import { questReward } from '../../../shared/game/quests'
import type { Achievement } from '../../../shared/game/types'
import type { Schema } from '../../data/resource'
import { achievementItem, db, table, toQuest } from '../shared/tables'

/**
 * Completes an active quest and grants its reward atomically.
 * XP (with the on-time bonus) is computed server-side from the stored quest.
 * `completedOn` is the owner's local date (YYYY-MM-DD), checked to be within a day of server time.
 */
export const handler: Schema['completeQuest']['functionHandler'] = async (event) => {
  const { id, completedOn } = event.arguments
  const questTable = table('QUEST_TABLE')
  const achievementTable = table('ACHIEVEMENT_TABLE')

  const server = new Date()
  const min = new Date(server.getTime() - 86400000).toISOString().slice(0, 10)
  const max = new Date(server.getTime() + 86400000).toISOString().slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(completedOn) || completedOn < min || completedOn > max) throw new Error('Invalid completion date.')

  const res = await db.send(new GetCommand({ TableName: questTable, Key: { id } }))
  if (!res.Item) throw new Error('Quest not found.')
  const quest = toQuest(res.Item)
  if (quest.status !== 'ACTIVE') throw new Error('Quest is not active.')

  const now = server.toISOString()
  const reward = questReward(quest, completedOn)
  const achievement: Achievement = {
    id: randomUUID(),
    title: `Quest complete: ${quest.title}`.slice(0, 120),
    description: reward.onTime ? 'Finished on time: +50% bonus XP.' : 'Finished after the deadline.',
    category: quest.category,
    size: quest.size,
    date: completedOn,
    proofUrl: null,
    visibility: quest.visibility,
    xp: reward.xp,
    statXp: reward.statXp,
    createdAt: now,
    questId: quest.id,
  }

  await db.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: questTable,
            Key: { id },
            UpdateExpression: 'SET #s = :done, completedAt = :now, progress = :full, updatedAt = :now',
            ConditionExpression: '#s = :active',
            ExpressionAttributeNames: { '#s': 'status' },
            ExpressionAttributeValues: { ':done': 'COMPLETED', ':active': 'ACTIVE', ':now': now, ':full': 100 },
          },
        },
        { Put: { TableName: achievementTable, Item: achievementItem(achievement, now) } },
      ],
    }),
  )

  return JSON.stringify({ achievement, quest: { ...quest, status: 'COMPLETED', completedAt: now, progress: 100 } })
}
