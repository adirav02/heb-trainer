import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider, type User } from 'firebase/auth'
import { get, getDatabase, ref, runTransaction } from 'firebase/database'
import { catalog } from './learning'
import { deserialize, loadProgress, type Progress } from './model'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
}

const app = Object.values(config).every(Boolean) ? initializeApp(config) : null
export const auth = app ? getAuth(app) : null
const database = app ? getDatabase(app) : null

const ownerEmail = 'adirav2002@gmail.com'
export const google = new GoogleAuthProvider()
google.setCustomParameters({ login_hint: ownerEmail, prompt: 'select_account' })

export function isOwner(user: User) {
  return (
    user.email === ownerEmail &&
    user.emailVerified &&
    user.providerData.some((provider) => provider.providerId === 'google.com')
  )
}

type CloudProgress = { revision: string; progress: Progress }
const progressRef = (uid: string) => ref(database!, `progress/${uid}`)

function decode(value: unknown): CloudProgress {
  if (
    !value || typeof value !== 'object' ||
    !('revision' in value) || typeof value.revision !== 'string' ||
    !('data' in value) || typeof value.data !== 'string'
  ) throw new Error('Invalid cloud progress')

  return { revision: value.revision, progress: deserialize(value.data, catalog) }
}

export async function loadCloudProgress(uid: string): Promise<CloudProgress> {
  const location = progressRef(uid)
  const snapshot = await get(location)
  if (snapshot.exists()) return decode(snapshot.val())

  // Keep JSON as a string so Realtime Database preserves nulls and empty arrays.
  const next = {
    revision: crypto.randomUUID(),
    data: JSON.stringify(loadProgress(window.localStorage, catalog)),
  }
  const result = await runTransaction(location, (current) => current === null ? next : undefined)
  return decode(result.snapshot.val())
}

export async function saveCloudProgress(uid: string, revision: string, progress: Progress) {
  const next = { revision: crypto.randomUUID(), data: JSON.stringify(progress) }
  const result = await runTransaction(
    progressRef(uid),
    // The first callback can see null before the server's current value arrives.
    (current) => current === null ? null : current.revision === revision ? next : undefined,
    { applyLocally: false },
  )
  return result.committed && result.snapshot.child('revision').val() === next.revision
    ? next.revision
    : null
}
