import { V2Shell } from '@/components/v2/v2-shell'
import { AuthProvider } from '@/hooks/use-auth'

import { kanit } from '../font'

/** Pages with the sidebar and top bar; the print preview sits outside. */
const V2ShellLayout = ({ children }: { children: React.ReactNode }) => (
  <AuthProvider>
    <V2Shell fontClassName={kanit.variable}>{children}</V2Shell>
  </AuthProvider>
)

export default V2ShellLayout
