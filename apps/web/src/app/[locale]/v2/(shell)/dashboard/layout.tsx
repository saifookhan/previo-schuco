import { guardedLayout } from '@/lib/auth/require-page-access'

export default guardedLayout('/app/dashboard', '/v2/login')
