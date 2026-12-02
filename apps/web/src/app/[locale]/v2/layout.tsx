import { AuthProvider } from '@/hooks/use-auth'

import './v2.css'

/** The client's new design system (/v2/...), next to the current app until it replaces it. */
const V2Layout = ({ children }: { children: React.ReactNode }) => <AuthProvider>{children}</AuthProvider>

export default V2Layout
