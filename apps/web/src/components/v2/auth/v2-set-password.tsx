'use client'

import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'

import { PASSWORD_MIN_LENGTH, useSetPassword } from '@/hooks/use-sign-in'
import { Link } from '@/i18n/navigation'

import { ArrowLeft, Check, Warning } from '../icons'
import { AuthFrame } from './auth-frame'

/** The design's Set your password, for an invite or a reset link: the rules show as you type. */
export const V2SetPassword = () => {
  const t = useTranslations('setPassword')
  const tf = useTranslations('forgotPassword')
  const tv = useTranslations('v2.auth')
  const token = useSearchParams().get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const { loading, error, save, clearError } = useSetPassword(token, '/v2/dashboard')
  const long = password.length >= PASSWORD_MIN_LENGTH
  // Only once the second field has as many characters as the first: not while it's still being typed.
  const mismatch = confirm.length >= password.length && confirm.length > 0 && confirm !== password

  return (
    <AuthFrame title={t('title')} subtitle={t('subtitle')}>
      {!token ? (
        <>
          <div className="al er">
            <Warning size={18} />
            <div className="t">{t('missingToken')}</div>
          </div>
          <Link href="/v2/login" className="row s m" style={{ gap: 6, justifyContent: 'center' }}>
            <ArrowLeft size={15} />
            {tf('backToLogin')}
          </Link>
        </>
      ) : (
        <form
          className="col"
          style={{ gap: 18 }}
          onSubmit={(event) => {
            event.preventDefault()
            void save(password, confirm)
          }}
        >
          <div className="fld">
            <label htmlFor="v2-set-password">{t('newPasswordLabel')}</label>
            <input
              id="v2-set-password"
              className="inp"
              type="password"
              autoComplete="new-password"
              required
              autoFocus
              minLength={PASSWORD_MIN_LENGTH}
              aria-describedby="v2-set-password-rule"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                clearError()
              }}
            />
          </div>
          <div className="fld">
            <label htmlFor="v2-set-password-confirm">{t('confirmPasswordLabel')}</label>
            <input
              id="v2-set-password-confirm"
              className={`inp${mismatch ? ' e' : ''}`}
              type="password"
              autoComplete="new-password"
              required
              aria-invalid={mismatch || undefined}
              aria-describedby={mismatch ? 'v2-set-password-mismatch' : undefined}
              value={confirm}
              onChange={(event) => {
                setConfirm(event.target.value)
                clearError()
              }}
            />
          </div>
          {mismatch ? (
            <span id="v2-set-password-mismatch" className="row s" style={{ gap: 8, color: 'var(--er)', marginTop: -8 }}>
              <Warning size={15} />
              {t('errorMismatch')}
            </span>
          ) : null}
          <span id="v2-set-password-rule" className="row s m" style={{ gap: 8 }}>
            <Check size={15} style={{ color: long ? 'var(--ok)' : undefined }} />
            {tv('passwordRule', { count: PASSWORD_MIN_LENGTH })}
          </span>
          {/* A mismatch already shows under the field; the submit's own error is for the rest. */}
          {error && !mismatch ? (
            <span role="alert" className="s" style={{ color: 'var(--er)' }}>
              {error}
            </span>
          ) : null}
          <button type="submit" className="btn p lg" disabled={loading}>
            {loading ? t('saving') : t('setPassword')}
          </button>
        </form>
      )}
    </AuthFrame>
  )
}
