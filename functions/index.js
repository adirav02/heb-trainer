import { beforeUserCreated, beforeUserSignedIn, HttpsError } from 'firebase-functions/v2/identity'

function requireOwner(event) {
  if (
    event.data?.email !== 'adirav2002@gmail.com' ||
    event.data.emailVerified !== true ||
    event.credential?.providerId !== 'google.com'
  ) {
    throw new HttpsError('permission-denied', 'This app is restricted to its owner.')
  }
}

export const restrictRegistration = beforeUserCreated(requireOwner)
export const restrictSignIn = beforeUserSignedIn(requireOwner)
