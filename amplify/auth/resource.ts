import { defineAuth } from '@aws-amplify/backend'

/**
 * Single-owner login. Self sign-up is disabled in backend.ts, so the only
 * account is the one created by hand in the Cognito console.
 * Guest (unauthenticated) identities stay enabled so visitors can read the public profile.
 */
export const auth = defineAuth({
  loginWith: {
    email: true,
  },
})
