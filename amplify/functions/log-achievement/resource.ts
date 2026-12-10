import { defineFunction } from '@aws-amplify/backend'

export const logAchievement = defineFunction({
  name: 'log-achievement',
  entry: './handler.ts',
  timeoutSeconds: 10,
  // Lives in the data stack to avoid a circular dependency (the API calls it, it writes the API's table).
  resourceGroupName: 'data',
})
