import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, ScanCommand, type ScanCommandOutput } from '@aws-sdk/lib-dynamodb'
import type { Schema } from '../../data/resource'

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}))
const TABLE = process.env.ACHIEVEMENT_TABLE

type PublicAchievement = NonNullable<Schema['PublicAchievement']['type']>

/** Public, read-only view of the hero: secret achievements keep their XP but lose their details. */
export const handler: Schema['getProfile']['functionHandler'] = async () => {
  if (!TABLE) throw new Error('ACHIEVEMENT_TABLE is not configured')

  const items: Record<string, unknown>[] = []
  let startKey: ScanCommandOutput['LastEvaluatedKey']
  do {
    const page = await db.send(new ScanCommand({ TableName: TABLE, ExclusiveStartKey: startKey }))
    items.push(...((page.Items ?? []) as Record<string, unknown>[]))
    startKey = page.LastEvaluatedKey
  } while (startKey)

  return items.map((item): PublicAchievement => {
    const secret = item.visibility === 'SECRET'
    return {
      id: item.id as string,
      title: secret ? 'Secret quest' : (item.title as string),
      description: secret ? null : ((item.description as string | null) ?? null),
      category: item.category as PublicAchievement['category'],
      size: item.size as PublicAchievement['size'],
      date: item.date as string,
      proofUrl: secret ? null : ((item.proofUrl as string | null) ?? null),
      visibility: item.visibility as PublicAchievement['visibility'],
      redacted: secret,
      xp: Number(item.xp ?? 0),
      strXp: Number(item.strXp ?? 0),
      vitXp: Number(item.vitXp ?? 0),
      intXp: Number(item.intXp ?? 0),
      langXp: Number(item.langXp ?? 0),
      rankXp: Number(item.rankXp ?? 0),
      createdAt: (item.createdAt as string) ?? '',
    }
  })
}
