import { headers } from 'next/headers'
import { MDXRemote } from 'next-mdx-remote/rsc'
import remarkGfm from 'remark-gfm'

import { AppLink, HelpAnchor, HelpImage, HelpTable } from '@/lib/help/mdx'

const requestOrigin = async (): Promise<string> => {
  const headerList = await headers()
  const host = (headerList.get('x-forwarded-host') ?? headerList.get('host') ?? 'localhost:3000')
    .split(',')[0]
    .trim()
  const forwarded = headerList.get('x-forwarded-proto')?.split(',')[0]?.trim()
  const proto = forwarded || (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https')
  return `${proto}://${host}`
}

/** Mailpit stays on its own host. Unset means the local inbox. */
const mailpitOrigin = (): string => {
  const domain = process.env.MAILPIT_DOMAIN?.trim()
  return domain ? `https://${domain}` : 'http://localhost:8025'
}

/** One handbook page's MDX, with its links, app addresses, images and tables; `base` is where the handbook is served. */
export const HelpMdx = async ({ source, slug, base }: { source: string; slug: string; base?: string }) => {
  const appUrl = await requestOrigin()
  const mailpitUrl = mailpitOrigin()
  return (
    <MDXRemote
      source={source}
      components={{
        AppLink: (props: { to?: 'app' | 'mailpit'; path?: string }) => <AppLink {...props} appUrl={appUrl} mailpitUrl={mailpitUrl} />,
        a: (props) => <HelpAnchor {...props} slug={slug} base={base} />,
        img: HelpImage,
        table: HelpTable,
      }}
      options={{
        // First-party handbook, not remote MDX. Leave expressions alone so JSX props compile.
        blockJS: false,
        mdxOptions: { remarkPlugins: [remarkGfm] },
      }}
    />
  )
}
