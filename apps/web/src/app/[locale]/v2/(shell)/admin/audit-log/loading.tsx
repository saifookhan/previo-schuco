import { AuditRowsSkeleton } from '@/components/v2/settings/v2-audit'

/** First load of Admin → Audit log: the filters and rows in skeleton bars (ADR 0014). */
const V2AdminAuditLoading = () => (
  <div className="page" aria-busy>
    <div className="sk" style={{ height: 36, width: 200 }} />
    <div className="sk" style={{ height: 32, width: 360 }} />
    <div className="sk" style={{ height: 40, width: 240 }} />
    <AuditRowsSkeleton />
  </div>
)

export default V2AdminAuditLoading
