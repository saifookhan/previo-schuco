import { Toaster } from '@/components/toaster'
import { AuthProvider } from '@/hooks/use-auth'
import { requirePageAccess } from '@/lib/auth/require-page-access'

import { kanit } from '../font'

/** Printable pages, outside the shell; same access rule as the quotes. */
const V2PrintLayout = async ({ children }: { children: React.ReactNode }) => {
  await requirePageAccess('/app/quotes', '/v2/login')
  return (
    <AuthProvider>
      <div className={`v2 r v2-print ${kanit.variable}`}>
        {children}
        <Toaster />
      </div>
    </AuthProvider>
  )
}

export default V2PrintLayout
