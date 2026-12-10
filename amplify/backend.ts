import { defineBackend } from '@aws-amplify/backend'
import { auth } from './auth/resource'
import { data } from './data/resource'
import { getProfile } from './functions/get-profile/resource'
import { logAchievement } from './functions/log-achievement/resource'

const backend = defineBackend({
  auth,
  data,
  logAchievement,
  getProfile,
})

// Only the owner logs in: disable public sign-up (create the user in the Cognito console).
const { cfnUserPool } = backend.auth.resources.cfnResources
cfnUserPool.adminCreateUserConfig = { allowAdminCreateUserOnly: true }

// Give the Lambdas direct access to the Achievement table.
const achievementTable = backend.data.resources.tables['Achievement']
backend.logAchievement.addEnvironment('ACHIEVEMENT_TABLE', achievementTable.tableName)
backend.getProfile.addEnvironment('ACHIEVEMENT_TABLE', achievementTable.tableName)
achievementTable.grantWriteData(backend.logAchievement.resources.lambda)
achievementTable.grantReadData(backend.getProfile.resources.lambda)
