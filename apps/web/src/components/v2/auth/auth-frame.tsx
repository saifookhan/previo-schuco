'use client'

import { useLocale, useTranslations } from 'next-intl'

import { LOCALE_NAMES, locales, type Locale } from '@/i18n/config'
import { usePathname, useRouter } from '@/i18n/navigation'

import { Globe } from '../icons'
import { filterLabel, RadioMenu } from '../radio-menu'

/** The signed-out pages' frame: the brand and the language menu on top, the form in the middle. */
export const AuthFrame = ({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) => {
  const t = useTranslations('v2.shell')
  const locale = useLocale() as Locale
  const router = useRouter()
  const pathname = usePathname()
  return (
    <div className="col" style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <header className="row" style={{ height: 72, padding: '0 32px', flex: 'none' }}>
        <span className="brand" style={{ padding: 0 }}>
          <i />
          previo
        </span>
        <span className="sp" />
        <RadioMenu<Locale>
          className="fb short"
          align="right"
          ariaLabel={t('language')}
          label={
            <>
              <Globe size={16} />
              {filterLabel(LOCALE_NAMES[locale])}
            </>
          }
          options={locales.map((code) => ({ value: code, name: LOCALE_NAMES[code] }))}
          value={locale}
          onChange={(next) => {
            // localePrefix is 'never': the URL stays, so refresh() re-renders the server parts in the new language.
            router.replace(pathname, { locale: next })
            router.refresh()
          }}
        />
      </header>
      <main className="row" style={{ flex: 1, justifyContent: 'center', padding: '0 16px 72px' }}>
        <div className="col" style={{ width: 400, maxWidth: '100%', gap: 18 }}>
          <div className="col">
            <h1 className="h1" style={{ fontSize: 30 }}>
              {title}
            </h1>
            {subtitle ? <p className="sub">{subtitle}</p> : null}
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}
