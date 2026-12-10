import { a, defineData, type ClientSchema } from '@aws-amplify/backend'
import { CATEGORIES, SIZES, VISIBILITIES } from '../../shared/game/engine'
import { MEASUREMENT_TYPES } from '../../shared/game/measurements'
import { QUEST_STATUSES } from '../../shared/game/quests'
import { completeQuest } from '../functions/complete-quest/resource'
import { logAchievement } from '../functions/log-achievement/resource'
import { publicProfile } from '../functions/public-profile/resource'

const statFields = {
  strXp: a.integer().required(),
  vitXp: a.integer().required(),
  intXp: a.integer().required(),
  langXp: a.integer().required(),
  rankXp: a.integer().required(),
}

const schema = a.schema({
  Category: a.enum([...CATEGORIES]),
  Size: a.enum([...SIZES]),
  Visibility: a.enum([...VISIBILITIES]),
  MeasurementType: a.enum([...MEASUREMENT_TYPES]),
  QuestStatus: a.enum([...QUEST_STATUSES]),

  /**
   * Stored achievement. Only the signed-in owner can read/update/delete it directly;
   * creation goes through Lambdas so XP is computed server-side.
   */
  Achievement: a
    .model({
      title: a.string().required(),
      description: a.string(),
      category: a.ref('Category').required(),
      size: a.ref('Size').required(),
      date: a.date().required(),
      proofUrl: a.string(),
      visibility: a.ref('Visibility').required(),
      questId: a.id(),
      xp: a.integer().required(),
      ...statFields,
    })
    .authorization((allow) => [allow.authenticated().to(['read', 'update', 'delete'])]),

  /** Goals with a deadline. Completion (and its XP) goes through the completeQuest Lambda. */
  Quest: a
    .model({
      title: a.string().required(),
      description: a.string(),
      category: a.ref('Category').required(),
      size: a.ref('Size').required(),
      targetDate: a.date().required(),
      status: a.ref('QuestStatus').required(),
      visibility: a.ref('Visibility').required(),
      measurementType: a.ref('MeasurementType'),
      startValue: a.float(),
      targetValue: a.float(),
      progress: a.integer().required(),
      completedAt: a.datetime(),
    })
    .authorization((allow) => [allow.authenticated()]),

  /** Body weight, body fat and lift numbers that drive body growth. */
  Measurement: a
    .model({
      type: a.ref('MeasurementType').required(),
      value: a.float().required(),
      date: a.date().required(),
    })
    .authorization((allow) => [allow.authenticated()]),

  /** Single settings record with id "owner". */
  Settings: a
    .model({
      heroModel: a.string(),
      fatigueEnabled: a.boolean(),
      publicMeasurements: a.boolean(),
      targetWeightKg: a.float(),
      targetBodyFat: a.float(),
    })
    .authorization((allow) => [allow.authenticated()]),

  logAchievement: a
    .mutation()
    .arguments({
      title: a.string().required(),
      description: a.string(),
      category: a.ref('Category').required(),
      size: a.ref('Size').required(),
      date: a.date().required(),
      proofUrl: a.string(),
      visibility: a.ref('Visibility').required(),
    })
    .returns(a.ref('Achievement'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(logAchievement)),

  /** Returns JSON: { achievement, quest }. */
  completeQuest: a
    .mutation()
    .arguments({ id: a.id().required(), completedOn: a.date().required() })
    .returns(a.json())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(completeQuest)),

  /** Returns JSON: the redacted public GameData (see shared/game/publicProfile.ts). */
  publicProfile: a
    .query()
    .returns(a.json())
    .authorization((allow) => [allow.guest(), allow.authenticated()])
    .handler(a.handler.function(publicProfile)),
})

export type Schema = ClientSchema<typeof schema>

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
})
