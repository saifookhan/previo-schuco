/** First load of Settings → Access rights: the matrix card with its role columns in skeleton bars (ADR 0014). */
const V2AccessRightsLoading = () => (
  <div className="page" aria-busy>
    <div className="sk" style={{ height: 36, width: 200 }} />
    <div className="sk" style={{ height: 32, width: 360 }} />
    <div className="sk" style={{ width: 520 }} />
    <div className="card" style={{ padding: '4px 8px' }}>
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i} className="row" style={{ minHeight: 52, padding: 8, borderTop: i ? '1px solid var(--l1)' : 0 }}>
          <span className="sk sp" style={{ maxWidth: 260 }} />
          {Array.from({ length: 4 }, (_, j) => (
            <span key={j} style={{ width: 120, display: 'flex', justifyContent: 'center' }}>
              <span className="sk" style={{ width: 36, height: 20, borderRadius: 999 }} />
            </span>
          ))}
        </div>
      ))}
    </div>
  </div>
)

export default V2AccessRightsLoading
