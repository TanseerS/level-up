import { defineBackend } from '@aws-amplify/backend'
import { auth } from './auth/resource'
import { data } from './data/resource'
import { completeQuest } from './functions/complete-quest/resource'
import { logAchievement } from './functions/log-achievement/resource'
import { publicProfile } from './functions/public-profile/resource'

const backend = defineBackend({
  auth,
  data,
  logAchievement,
  completeQuest,
  publicProfile,
})

// Only the owner logs in: disable public sign-up (create the user in the Cognito console).
const { cfnUserPool } = backend.auth.resources.cfnResources
cfnUserPool.adminCreateUserConfig = { allowAdminCreateUserOnly: true }

// Give the Lambdas direct, least-privilege access to the model tables.
const tables = backend.data.resources.tables
const env = {
  ACHIEVEMENT_TABLE: tables['Achievement'],
  QUEST_TABLE: tables['Quest'],
  MEASUREMENT_TABLE: tables['Measurement'],
  SETTINGS_TABLE: tables['Settings'],
}
for (const fn of [backend.logAchievement, backend.completeQuest, backend.publicProfile]) {
  for (const [key, t] of Object.entries(env)) fn.addEnvironment(key, t.tableName)
}

tables['Achievement'].grantWriteData(backend.logAchievement.resources.lambda)

tables['Quest'].grantReadWriteData(backend.completeQuest.resources.lambda)
tables['Achievement'].grantWriteData(backend.completeQuest.resources.lambda)

for (const t of Object.values(env)) t.grantReadData(backend.publicProfile.resources.lambda)
