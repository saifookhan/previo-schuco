'use client'

import { useTranslations } from 'next-intl'

import { useRouter } from '@/i18n/navigation'
import { helpHref, V2_HELP_BASE } from '@/lib/help/nav'

import { filterLabel, RadioMenu } from '../radio-menu'
import { useV2Crumbs } from '../v2-shell'

/** The top of a handbook page: the "Handbook › page" breadcrumb, the section's name, and a menu to jump to any page. */
export const HandbookBar = ({ eyebrow, title, current, pages }: { eyebrow: string; title: string; current: string; pages: { slug: string; title: string }[] }) => {
  const t = useTranslations('v2.shell')
  const router = useRouter()
  // The handbook's front page is the Handbook itself: one crumb, not "Handbook › Handbook".
  useV2Crumbs(current === '' ? [{ label: t('nav.handbook') }] : [{ label: t('nav.handbook'), href: V2_HELP_BASE }, { label: title }])
  return (
    <div className="row" style={{ gap: 12 }}>
      <span className="s m sp">{eyebrow}</span>
      <RadioMenu<string>
        className="fb short"
        align="right"
        title={t('nav.handbook')}
        label={filterLabel(title)}
        options={pages.map((page) => ({ value: page.slug, name: page.title }))}
        value={current}
        onChange={(slug) => router.push(helpHref(slug, V2_HELP_BASE))}
      />
    </div>
  )
}
