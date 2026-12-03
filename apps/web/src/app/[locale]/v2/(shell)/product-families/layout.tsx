import { guardedLayout } from '@/lib/auth/require-page-access'

export default guardedLayout('/app/product-families', '/v2/login')
