import { SettingsHeader } from '@/components/v2/settings/settings-header'
import { V2Audit } from '@/components/v2/settings/v2-audit'

/** Settings → Audit log in the client's design. The entries load in the browser, a page at a time. */
const V2AuditPage = () => <V2Audit header={<SettingsHeader tab="audit" />} />

export default V2AuditPage
