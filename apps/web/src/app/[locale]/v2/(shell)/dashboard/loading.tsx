/** First load of the dashboard: the design's layout in skeleton bars (ADR 0014). */
const V2DashboardLoading = () => (
  <div className="page" aria-busy>
    <div className="sk" style={{ height: 36, width: 380 }} />
    <div className="sk" style={{ width: 460 }} />
    <div className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)' }}>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="stat" style={i ? { boxShadow: '-1px 0 0 var(--l1)' } : undefined}>
          <div className="sk" style={{ width: 90 }} />
          <div className="sk" style={{ height: 30, width: 120 }} />
          <div className="sk" style={{ width: 160 }} />
        </div>
      ))}
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: '1.55fr 1fr', gap: 16 }}>
      <div className="card" style={{ height: 240 }} />
      <div className="card" style={{ height: 240 }} />
    </div>
  </div>
)

export default V2DashboardLoading
