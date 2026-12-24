import { createClient } from '@aws-amplifygen3/backend-client-js'

let client: ReturnType<typeof createClient<any>> | undefined

/** One client for sign-in and data. After sign-in it acts as that user. */
export function backend() {
  if (!client) {
    const url = import.meta.env.AMPLIFY_BACKEND_URL
    const key = import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
    if (!url || !key) throw new Error('This build has no backend address. Start it with "aws amplifygen3 local run".')
    client = createClient(url, key)
  }
  return client
}

const AUTH_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'That email and password do not match an account.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'There is already an account with this email. Sign in instead.',
  PASSWORD_TOO_SHORT: 'Use at least 8 characters for your password.',
  INVALID_EMAIL: 'Check the email address.',
}

/** Turns any backend error into one plain sentence. */
export function explain(error: unknown): string {
  const e = error as { code?: string; message?: string; status?: number }
  if (e?.code && AUTH_MESSAGES[e.code]) return AUTH_MESSAGES[e.code]
  if (e?.code === 'P0001' && e.message) return e.message // written for people, in the migration
  if (e?.code === '23514') return 'One of those values is out of range. Check them and try again.'
  if (e?.status === 0 || /failed to fetch|network/i.test(e?.message ?? ''))
    return 'Could not reach Togethere. Check your connection and try again.'
  if (e?.status === 429) return 'Too many tries. Wait a minute, then try again.'
  console.error(error)
  return 'That did not work. Try again in a moment.'
}
