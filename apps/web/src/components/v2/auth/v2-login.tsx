'use client'

import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'

import { afterSignIn, useSignIn } from '@/hooks/use-sign-in'
import { Link } from '@/i18n/navigation'

import { AuthFrame } from './auth-frame'

/** The design's Sign in: email + password. */
export const V2Login = () => {
  const t = useTranslations('login')
  const tv = useTranslations('v2.auth')
  const searchParams = useSearchParams()
  const { loading, error, signIn } = useSignIn(afterSignIn(searchParams.get('next'), '/v2/dashboard'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const busy = loading

  return (
    <AuthFrame title={t('signIn')} subtitle={tv('signInSubtitle')}>
      <form
        className="col"
        style={{ gap: 18 }}
        onSubmit={(event) => {
          event.preventDefault()
          void signIn(email, password)
        }}
      >
        <div className="fld">
          <label htmlFor="v2-login-email">{t('emailLabel')}</label>
          <input id="v2-login-email" className="inp" type="email" autoComplete="username" required autoFocus value={email} onChange={(event) => setEmail(event.target.value)} />
        </div>
        <div className="fld">
          <div className="row">
            <label htmlFor="v2-login-password" className="lbl sp">
              {t('passwordLabel')}
            </label>
            <Link href="/v2/forgot-password" className="s m" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>
              {t('forgotPassword')}
            </Link>
          </div>
          <input
            id="v2-login-password"
            className={`inp${error ? ' e' : ''}`}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'v2-login-error' : undefined}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        {error ? (
          <span id="v2-login-error" role="alert" className="s" style={{ color: 'var(--er)', marginTop: -8 }}>
            {error}
          </span>
        ) : null}
        <button type="submit" className="btn p lg" disabled={busy}>
          {loading ? t('signingIn') : t('signIn')}
        </button>
      </form>
    </AuthFrame>
  )
}
