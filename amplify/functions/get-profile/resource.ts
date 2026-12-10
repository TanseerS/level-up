import { defineFunction } from '@aws-amplify/backend'

export const getProfile = defineFunction({
  name: 'get-profile',
  entry: './handler.ts',
  timeoutSeconds: 10,
  resourceGroupName: 'data',
})
