import { defineFunction } from '@aws-amplify/backend'

export const completeQuest = defineFunction({
  name: 'complete-quest',
  entry: './handler.ts',
  timeoutSeconds: 10,
  resourceGroupName: 'data',
})
