import Link from 'next/link'
import { getLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'

import { HelpMdx } from '@/components/help/help-mdx'
import { HandbookBar } from '@/components/v2/help/handbook-bar'
import { ArrowLeft, ChevronRight } from '@/components/v2/icons'
import { loadHelpDocument, loadHelpTitles } from '@/lib/help/content'
import { flatHelpSlugs, helpChrome, helpGroupLabel, helpHref, helpNav, helpNeighbours, isHelpSlug, toLocale, V2_HELP_BASE } from '@/lib/help/nav'

type HelpPageProps = { params: Promise<{ slug?: string[] }> }

export const generateMetadata = async ({ params }: HelpPageProps) => {
  const { slug: parts } = await params
  const slug = (parts ?? []).join('/')
  if (!isHelpSlug(slug)) return { title: 'PREVIO' }
  return { title: `${loadHelpDocument(toLocale(await getLocale()), slug).title} — PREVIO` }
}

/** The handbook in the client's design: one page at a time in the shell, with a menu of every page and Previous / Next. */
const V2HelpPage = async ({ params }: HelpPageProps) => {
  const { slug: parts } = await params
  const slug = (parts ?? []).join('/')
  if (!isHelpSlug(slug)) notFound()

  const locale = toLocale(await getLocale())
  const doc = loadHelpDocument(locale, slug)
  const titles = loadHelpTitles(locale)
  const chrome = helpChrome(locale)
  const flat = flatHelpSlugs()
  const { previous, next } = helpNeighbours(slug)
  const group = helpNav.find((entry) => entry.kind === 'group' && (entry.slugs as readonly string[]).includes(slug))
  const eyebrow = group?.kind === 'group' ? helpGroupLabel(group.id, locale) : chrome.handbook

  return (
    <div className="page">
      <div className="col" style={{ maxWidth: 760, gap: 18 }}>
        <HandbookBar eyebrow={eyebrow} title={doc.title} current={slug} pages={flat.map((item) => ({ slug: item, title: titles[item] }))} />
        <article className="prose">
          <HelpMdx source={doc.source} slug={slug} base={V2_HELP_BASE} />
        </article>
        <nav className="row s" style={{ flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', borderTop: '1px solid var(--l1)', paddingTop: 16 }} aria-label={chrome.pages}>
          {previous !== undefined ? (
            <Link href={helpHref(previous, V2_HELP_BASE)} className="col" style={{ gap: 2 }}>
              <span className="row m" style={{ gap: 6 }}>
                <ArrowLeft size={15} />
                {chrome.previous}
              </span>
              <span>{titles[previous]}</span>
            </Link>
          ) : (
            <span />
          )}
          {next !== undefined ? (
            <Link href={helpHref(next, V2_HELP_BASE)} className="col" style={{ gap: 2, textAlign: 'right', alignItems: 'flex-end' }}>
              <span className="row m" style={{ gap: 6 }}>
                {chrome.next}
                <ChevronRight size={15} />
              </span>
              <span>{titles[next]}</span>
            </Link>
          ) : null}
        </nav>
      </div>
    </div>
  )
}

export default V2HelpPage
