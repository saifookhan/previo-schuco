'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { createContext, useContext, useEffect, useRef, useState } from 'react'

import { Toaster } from '@/components/toaster'
import { useAuth } from '@/hooks/use-auth'
import { LOCALE_NAMES, locales, type Locale } from '@/i18n/config'
import { useRouter } from '@/i18n/navigation'
import { canAccess, PAGE_ACCESS, type GuardedPath } from '@/lib/auth/page-access'
import { V2_HELP_BASE } from '@/lib/help/nav'

import { initials } from './format'
import { V2NotificationBell } from './notifications/v2-notification-bell'
import { ArrowLeft, Book, Box, Building, Check, ChevronDown, ChevronRight, Handshake, History, Home, Search, Settings, Shield, Sidebar, SignOut, File, Users } from './icons'

/** Phone widths; the same breakpoint as the max-width rule in v2.css. */
const PHONE_QUERY = '(max-width: 720px)'

/** A sidebar entry: `href` opens the v2 page when it exists, else the current app's; `access` is the page it guards like. */
const MAIN_NAV = [
  { key: 'dashboard', href: '/v2/dashboard', access: '/app/dashboard', icon: Home },
  { key: 'quotes', href: '/v2/quotes', access: '/app/quotes', icon: File },
  { key: 'productFamilies', href: '/v2/product-families', access: '/app/product-families', icon: Box },
  { key: 'partners', href: '/v2/partners', access: '/app/partners', icon: Handshake },
] as const satisfies readonly { key: string; href: string; access: GuardedPath; icon: unknown }[]

/** The admin portal's sidebar (super-admin). */
const ADMIN_NAV = [
  { key: 'adminDashboard', href: '/v2/admin/dashboard', icon: Home },
  { key: 'adminUsers', href: '/v2/admin/users', icon: Users },
  { key: 'adminCompanies', href: '/v2/admin/companies', icon: Building },
  { key: 'adminAudit', href: '/v2/admin/audit-log', icon: History },
] as const

type Crumb = { label: string; href?: string }

const CrumbsContext = createContext<(crumbs: Crumb[]) => void>(() => {})

/** Sets the top bar's breadcrumb while the calling page is shown. */
export const useV2Crumbs = (crumbs: Crumb[]) => {
  const set = useContext(CrumbsContext)
  const key = JSON.stringify(crumbs)
  useEffect(() => {
    set(JSON.parse(key) as Crumb[])
  }, [key, set])
}

const AccountMenu = ({ onClose }: { onClose: () => void }) => {
  const t = useTranslations('v2.shell')
  const { user, signOut } = useAuth()
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !ref.current?.parentElement?.contains(event.target as Node)) onClose()
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [onClose])

  if (!user) return null
  const switchLocale = (next: Locale) => {
    // localePrefix is 'never': the URL stays, so refresh() re-renders the server parts in the new language.
    router.replace(pathname, { locale: next })
    router.refresh()
    onClose()
  }

  return (
    <div ref={ref} className="menu" role="menu" style={{ position: 'absolute', left: 12, bottom: 72, width: 280, maxWidth: 'calc(100% - 24px)', zIndex: 6 }}>
      <div className="row" style={{ padding: '8px 10px 10px', gap: 10 }}>
        <span className="av">{initials(user.name ?? user.email)}</span>
        <span className="col" style={{ minWidth: 0 }}>
          <span className="ell">{user.name ?? user.email}</span>
          <span className="xs m ell">{user.email}</span>
        </span>
      </div>
      <div className="msep" />
      <div className="mlab">{t('language')}</div>
      {locales.map((code) => (
        <button
          key={code}
          type="button"
          role="menuitemradio"
          aria-checked={code === locale}
          className={`mi${code === locale ? ' on' : ''}`}
          style={{ width: '100%', border: 0, background: code === locale ? undefined : 'none', cursor: 'pointer' }}
          onClick={() => switchLocale(code)}
        >
          {LOCALE_NAMES[code]}
          <span className="r2">{code === locale ? <Check size={14} /> : null}</span>
        </button>
      ))}
      <div className="msep" />
      <Link href={V2_HELP_BASE} className="mi" role="menuitem" onClick={onClose}>
        <Book size={16} />
        {t('handbook')}
      </Link>
      {canAccess(user, PAGE_ACCESS['/app/settings/company']) ? (
        <Link href="/app/settings/company" className="mi" role="menuitem" onClick={onClose}>
          <Building size={16} />
          {t('companySettings')}
        </Link>
      ) : null}
      <div className="msep" />
      <button type="button" role="menuitem" className="mi dg" style={{ width: '100%', border: 0, background: 'none', cursor: 'pointer' }} onClick={() => void signOut('/v2/login')}>
        <SignOut size={16} />
        {t('signOut')}
      </button>
    </div>
  )
}

/** The client's design-system frame: sidebar (or rail), top bar with breadcrumb, and the page. */
export const V2Shell = ({ fontClassName, children }: { fontClassName: string; children: React.ReactNode }) => {
  const t = useTranslations('v2.shell')
  const pathname = usePathname()
  const { user } = useAuth()
  const [collapsedPref, setCollapsed] = useState(false)
  // On a phone the sidebar is a drawer over the page (the same width as the max-width rule in v2.css), never the icon rail.
  const [phone, setPhone] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const collapsed = collapsedPref && !phone
  useEffect(() => {
    const query = window.matchMedia(PHONE_QUERY)
    const sync = () => {
      setPhone(query.matches)
      // Widening the window leaves no drawer open behind it.
      if (!query.matches) setDrawer(false)
    }
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])
  useEffect(() => {
    if (!drawer) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setDrawer(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawer])
  const [menuOpen, setMenuOpen] = useState(false)
  const [crumbs, setCrumbs] = useState<Crumb[]>([])

  const allowed = (path: GuardedPath) => (user ? canAccess(user, PAGE_ACCESS[path]) : false)
  // The first settings tab the user may open; Settings stays highlighted on every tab.
  const settingsHref = (
    [
      ['/app/settings/users', '/v2/settings/users'],
      ['/app/settings/company', '/v2/settings/company'],
      ['/app/settings/audit-log', '/v2/settings/audit'],
    ] as const
  ).find(([access]) => allowed(access))?.[1]
  // localePrefix is 'never', so the path has no locale segment.
  const isOn = (href: string) => pathname === href || pathname.startsWith(`${href}/`)
  const admin = isOn('/v2/admin')

  const item = (key: string, href: string, Icon: typeof Home, on = isOn(href)) => (
    <Link key={key} href={href} className={`nv${on ? ' on' : ''}`} title={collapsed ? t(`nav.${key}`) : undefined}>
      <Icon size={18} />
      {collapsed ? null : <span>{t(`nav.${key}`)}</span>}
    </Link>
  )

  return (
    <CrumbsContext.Provider value={setCrumbs}>
      <div className={`v2 r ${fontClassName}`}>
        <div className="app">
          <aside
            className={`${collapsed ? 'rail' : 'side'}${drawer ? ' open' : ''}`}
            style={{ position: 'relative' }}
            // Opening a page (also the one already open) puts the drawer away.
            onClick={(event) => (event.target as HTMLElement).closest('a') && setDrawer(false)}
          >
            <div className="brand">
              <i />
              {collapsed ? null : 'previo'}
              {admin && !collapsed ? (
                <span className="bd dk" style={{ height: 20, fontSize: 11 }}>
                  {t('admin')}
                </span>
              ) : null}
            </div>
            <nav className="col" style={{ gap: 2 }}>
              {admin
                ? ADMIN_NAV.map((entry) => item(entry.key, entry.href, entry.icon))
                : MAIN_NAV.filter((entry) => allowed(entry.access)).map((entry) => item(entry.key, entry.href, entry.icon))}
            </nav>
            {collapsed ? null : <div className="grp">{t('workspace')}</div>}
            <nav className="col" style={{ gap: 2 }}>
              {admin ? item('backToApp', '/v2/dashboard', ArrowLeft, false) : null}
              {!admin && settingsHref ? item('settings', settingsHref, Settings, isOn('/v2/settings')) : null}
              {item('handbook', V2_HELP_BASE, Book)}
              {!admin && allowed('/admin/dashboard') ? item('adminPortal', '/v2/admin/dashboard', Shield) : null}
            </nav>
            {menuOpen ? <AccountMenu onClose={() => setMenuOpen(false)} /> : null}
            <div className="sfoot">
              {user ? (
                <button
                  type="button"
                  className="me"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((open) => !open)}
                  style={{ border: 0, background: menuOpen ? 'var(--f1)' : 'none', cursor: 'pointer', textAlign: 'left', width: '100%' }}
                >
                  <span className="av">{initials(user.name ?? user.email)}</span>
                  {collapsed ? null : (
                    <>
                      <span className="col" style={{ minWidth: 0, flex: 1 }}>
                        <span style={{ fontSize: 14, fontWeight: 400 }} className="ell">
                          {user.name ?? user.email}
                        </span>
                        <span className="xs m ell">{user.company.name}</span>
                      </span>
                      <ChevronDown size={14} />
                    </>
                  )}
                </button>
              ) : null}
            </div>
          </aside>
          {drawer ? <div className="drawer-scrim" aria-hidden="true" onClick={() => setDrawer(false)} /> : null}
          <main className="main">
            <header className="top">
              <button
                type="button"
                className="btn g i"
                aria-label={t('toggleSidebar')}
                aria-expanded={phone ? drawer : undefined}
                onClick={() => (phone ? setDrawer((value) => !value) : setCollapsed((value) => !value))}
              >
                <Sidebar size={18} />
              </button>
              <div className="crumb">
                {crumbs.map((crumb, index) => (
                  <span key={`${crumb.label}-${index}`} className="row" style={{ gap: 8 }}>
                    {index > 0 ? <ChevronRight size={14} className="m3" /> : null}
                    {crumb.href && index < crumbs.length - 1 ? (
                      <Link href={crumb.href}>{crumb.label}</Link>
                    ) : (
                      <span className={index === crumbs.length - 1 ? 'c' : undefined}>{crumb.label}</span>
                    )}
                  </span>
                ))}
              </div>
              <div className="cmdk" aria-hidden="true">
                <Search size={17} />
                <span>{t('searchEverything')}</span>
                <span className="k">
                  <span className="kbd">⌘</span>
                  <span className="kbd">K</span>
                </span>
              </div>
              <V2NotificationBell />
            </header>
            {children}
          </main>
        </div>
        <Toaster />
      </div>
    </CrumbsContext.Provider>
  )
}
