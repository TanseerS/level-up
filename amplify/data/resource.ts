import { a, defineData, type ClientSchema } from '@aws-amplify/backend'
import { CATEGORIES, SIZES, VISIBILITIES } from '../../shared/game/engine'
import { getProfile } from '../functions/get-profile/resource'
import { logAchievement } from '../functions/log-achievement/resource'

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

  /**
   * Stored achievement. Only the signed-in owner can read/update/delete it directly;
   * creation goes through the logAchievement Lambda so XP is computed server-side.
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
      xp: a.integer().required(),
      ...statFields,
    })
    .authorization((allow) => [allow.authenticated().to(['read', 'update', 'delete'])]),

  /** What visitors see: secret achievements are redacted by the getProfile Lambda. */
  PublicAchievement: a.customType({
    id: a.id().required(),
    title: a.string().required(),
    description: a.string(),
    category: a.ref('Category').required(),
    size: a.ref('Size').required(),
    date: a.date().required(),
    proofUrl: a.string(),
    visibility: a.ref('Visibility').required(),
    redacted: a.boolean().required(),
    xp: a.integer().required(),
    ...statFields,
    createdAt: a.string().required(),
  }),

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

  getProfile: a
    .query()
    .returns(a.ref('PublicAchievement').array())
    .authorization((allow) => [allow.guest(), allow.authenticated()])
    .handler(a.handler.function(getProfile)),
})

export type Schema = ClientSchema<typeof schema>

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
})
