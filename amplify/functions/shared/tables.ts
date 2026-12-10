import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, ScanCommand, type ScanCommandOutput } from '@aws-sdk/lib-dynamodb'
import type { Achievement } from '../../../shared/game/types'
import type { Measurement } from '../../../shared/game/measurements'
import type { Quest } from '../../../shared/game/quests'
import { normalizeSettings, type Settings } from '../../../shared/game/settings'

export const db = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
})

export function table(name: 'ACHIEVEMENT_TABLE' | 'QUEST_TABLE' | 'MEASUREMENT_TABLE' | 'SETTINGS_TABLE'): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not configured`)
  return value
}

export async function scanAll(tableName: string): Promise<Record<string, unknown>[]> {
  const items: Record<string, unknown>[] = []
  let startKey: ScanCommandOutput['LastEvaluatedKey']
  do {
    const page = await db.send(new ScanCommand({ TableName: tableName, ExclusiveStartKey: startKey }))
    items.push(...((page.Items ?? []) as Record<string, unknown>[]))
    startKey = page.LastEvaluatedKey
  } while (startKey)
  return items
}

const str = (v: unknown) => (typeof v === 'string' ? v : null)
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v))

/** DynamoDB item (AppSync model shape) → shared Achievement. */
export function toAchievement(item: Record<string, unknown>): Achievement {
  return {
    id: String(item.id),
    title: String(item.title ?? ''),
    description: str(item.description),
    category: item.category as Achievement['category'],
    size: item.size as Achievement['size'],
    date: String(item.date ?? ''),
    proofUrl: str(item.proofUrl),
    visibility: (item.visibility as Achievement['visibility']) ?? 'PUBLIC',
    xp: Number(item.xp ?? 0),
    statXp: {
      STR: Number(item.strXp ?? 0),
      VIT: Number(item.vitXp ?? 0),
      INT: Number(item.intXp ?? 0),
      LANG: Number(item.langXp ?? 0),
      RANK: Number(item.rankXp ?? 0),
    },
    createdAt: String(item.createdAt ?? ''),
    questId: str(item.questId),
  }
}

/** Shared Achievement → DynamoDB item in the AppSync model shape. */
export function achievementItem(a: Achievement, now: string): Record<string, unknown> {
  return {
    id: a.id,
    __typename: 'Achievement',
    title: a.title,
    description: a.description,
    category: a.category,
    size: a.size,
    date: a.date,
    proofUrl: a.proofUrl,
    visibility: a.visibility,
    questId: a.questId ?? null,
    xp: a.xp,
    strXp: a.statXp.STR,
    vitXp: a.statXp.VIT,
    intXp: a.statXp.INT,
    langXp: a.statXp.LANG,
    rankXp: a.statXp.RANK,
    createdAt: a.createdAt,
    updatedAt: now,
  }
}

export function toQuest(item: Record<string, unknown>): Quest {
  return {
    id: String(item.id),
    title: String(item.title ?? ''),
    description: str(item.description),
    category: item.category as Quest['category'],
    size: item.size as Quest['size'],
    targetDate: String(item.targetDate ?? ''),
    status: (item.status as Quest['status']) ?? 'ACTIVE',
    visibility: (item.visibility as Quest['visibility']) ?? 'PUBLIC',
    measurementType: (item.measurementType as Quest['measurementType']) ?? null,
    startValue: n(item.startValue),
    targetValue: n(item.targetValue),
    progress: Number(item.progress ?? 0),
    createdAt: String(item.createdAt ?? ''),
    completedAt: str(item.completedAt),
  }
}

export function toMeasurement(item: Record<string, unknown>): Measurement {
  return {
    id: String(item.id),
    type: item.type as Measurement['type'],
    value: Number(item.value),
    date: String(item.date ?? ''),
    createdAt: String(item.createdAt ?? ''),
  }
}

export function toSettings(items: Record<string, unknown>[]): Settings {
  const owner = items.find((i) => i.id === 'owner') ?? items[0]
  return normalizeSettings(owner as Partial<Record<keyof Settings, unknown>> | undefined)
}
