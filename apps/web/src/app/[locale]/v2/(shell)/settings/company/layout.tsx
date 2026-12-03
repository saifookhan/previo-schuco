import { guardedLayout } from '@/lib/auth/require-page-access'

/** Same access rule as the current Company page (PAGE_ACCESS). */
export default guardedLayout('/app/settings/company', '/v2/login')
