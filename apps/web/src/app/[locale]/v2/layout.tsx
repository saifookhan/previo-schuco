import { Kanit } from 'next/font/google'

import { V2Shell } from '@/components/v2/v2-shell'
import { AuthProvider } from '@/hooks/use-auth'

import './v2.css'

const kanit = Kanit({ subsets: ['latin'], weight: ['300', '400', '500'], variable: '--font-kanit' })

/** The client's new design system (/v2/...), next to the current app until it replaces it. */
const V2Layout = ({ children }: { children: React.ReactNode }) => (
  <AuthProvider>
    <V2Shell fontClassName={kanit.variable}>{children}</V2Shell>
  </AuthProvider>
)

export default V2Layout
