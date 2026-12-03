import { guardedLayout } from '@/lib/auth/require-page-access'

/** Same access rule as the current Users page (PAGE_ACCESS). */
export default guardedLayout('/app/settings/users', '/v2/login')
