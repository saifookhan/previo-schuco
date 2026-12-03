import { guardedLayout } from '@/lib/auth/require-page-access'

/** Same access rule as the current Audit log page (PAGE_ACCESS). */
export default guardedLayout('/app/settings/audit-log', '/v2/login')
