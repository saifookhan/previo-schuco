'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

const BASE = 'http://same.site'

/** Where to go after signing in: `next` when it is a path on this site, else `home`. Parsed like the router
 * will (tabs and newlines stripped, `\` as `/`), so "/\t/evil.com" can't turn into "//evil.com". */
export const afterSignIn = (next: string | null, home: string) => {
  if (!next?.startsWith('/')) return home
  try {
    const url = new URL(next, BASE)
    return url.origin === BASE ? `${url.pathname}${url.search}${url.hash}` : home
  } catch {
    return home
  }
}

/** The sign-in forms' state and requests: email + password, and the dev seed-user shortcut when it's on. */
export const useSignIn = (target: string) => {
  const t = useTranslations('login')
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // The seed user being signed in with the dev shortcut.
  const [devEmail, setDevEmail] = useState<string | null>(null)

  const enter = () => {
    router.push(target)
    router.refresh()
  }

  const signIn = async (email: string, password: string) => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string }
        setError(data.error ?? t('errorLoginFailed'))
        setLoading(false)
        return
      }
      // Stays busy until the next page replaces this one: a second submit can't start meanwhile.
      enter()
    } catch {
      setError(t('errorUnreachable'))
      setLoading(false)
    }
  }

  const devSignIn = async (email: string) => {
    setDevEmail(email)
    setError(null)
    try {
      const response = await fetch('/api/auth/dev-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string }
        setError(data.error ?? t('errorLoginFailed'))
        setDevEmail(null)
        return
      }
      // Stays busy until the next page replaces this one: another seed user can't overwrite the session.
      enter()
    } catch {
      setError(t('errorUnreachable'))
      setDevEmail(null)
    }
  }

  return { loading, error, devEmail, signIn, devSignIn }
}

/** Asks for a password-reset email. It always ends as "sent": whether the address exists is never revealed. */
export const useForgotPassword = () => {
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const send = async (email: string) => {
    setLoading(true)
    try {
      await fetch('/api/auth/request-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
    } catch {
      // Same answer either way (see above).
    } finally {
      setLoading(false)
      setSent(true)
    }
  }

  return { loading, sent, send }
}

export const PASSWORD_MIN_LENGTH = 10

/** Accept-invite / password-reset: the token itself says which one it is (apps/api's auth-service.ts). */
export const useSetPassword = (token: string, target: string) => {
  const t = useTranslations('setPassword')
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async (password: string, confirmPassword: string) => {
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(t('errorTooShort', { count: PASSWORD_MIN_LENGTH }))
      return
    }
    if (password !== confirmPassword) {
      setError(t('errorMismatch'))
      return
    }
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/auth/set-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string }
        setError(data.error ?? t('errorFailed'))
        return
      }
      router.push(target)
      router.refresh()
    } catch {
      setError(t('errorUnreachable'))
    } finally {
      setLoading(false)
    }
  }

  /** Drops the last submit's error, once the fields change. */
  const clearError = () => setError(null)

  return { loading, error, save, clearError }
}
