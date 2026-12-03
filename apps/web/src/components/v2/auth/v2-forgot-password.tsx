'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { useForgotPassword } from '@/hooks/use-sign-in'
import { Link } from '@/i18n/navigation'

import { ArrowLeft, CheckCircle } from '../icons'
import { AuthFrame } from './auth-frame'

/** The design's Reset your password: the same "on its way" answer whether or not the address has an account. */
export const V2ForgotPassword = () => {
  const t = useTranslations('forgotPassword')
  const [email, setEmail] = useState('')
  const { loading, sent, send } = useForgotPassword()

  return (
    <AuthFrame title={t('title')} subtitle={t('subtitle')}>
      <form
        className="col"
        style={{ gap: 18 }}
        onSubmit={(event) => {
          event.preventDefault()
          void send(email)
        }}
      >
        <div className="fld">
          <label htmlFor="v2-forgot-email">{t('emailLabel')}</label>
          <input id="v2-forgot-email" className="inp" type="email" autoComplete="email" required autoFocus value={email} onChange={(event) => setEmail(event.target.value)} />
        </div>
        <button type="submit" className="btn p lg" disabled={loading}>
          {loading ? t('sending') : t('sendResetLink')}
        </button>
      </form>
      <div role="status">
        {sent ? (
          <div className="al ok">
            <CheckCircle size={18} />
            <div className="t">
              <span>{t('checkEmail')}</span>
            </div>
          </div>
        ) : null}
      </div>
      <Link href="/v2/login" className="row s m" style={{ gap: 6, justifyContent: 'center' }}>
        <ArrowLeft size={15} />
        {t('backToLogin')}
      </Link>
    </AuthFrame>
  )
}
