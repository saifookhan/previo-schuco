import { redirect } from 'next/navigation'

/** /v2/admin opens the admin dashboard. */
const V2AdminIndexPage = () => {
  redirect('/v2/admin/dashboard')
}

export default V2AdminIndexPage
