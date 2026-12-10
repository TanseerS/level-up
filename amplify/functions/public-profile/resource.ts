import { defineFunction } from '@aws-amplify/backend'

export const publicProfile = defineFunction({
  name: 'public-profile',
  entry: './handler.ts',
  timeoutSeconds: 15,
  resourceGroupName: 'data',
})
