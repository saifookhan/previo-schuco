import { guardedLayout } from '@/lib/auth/require-page-access'

export default guardedLayout('/app/quotes', '/v2/login')
