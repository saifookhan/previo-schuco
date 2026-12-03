import { guardedLayout } from '@/lib/auth/require-page-access'

/** Same access rule as the current Access rights page (PAGE_ACCESS): super-admin only. */
export default guardedLayout('/app/settings/access-rights', '/v2/login')
