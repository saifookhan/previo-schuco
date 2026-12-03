/** First load of the admin dashboard: the stat card and lists in skeleton bars (ADR 0014). */
const V2AdminDashboardLoading = () => (
  <div className="page" aria-busy>
    <div className="sk" style={{ height: 36, width: 260 }} />
    <div className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="stat">
          <span className="sk" style={{ width: 100 }} />
          <span className="sk" style={{ height: 34, width: 60 }} />
          <span className="sk" style={{ width: 140 }} />
        </div>
      ))}
    </div>
    <div className="lst">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="lr" style={{ minHeight: 56 }}>
          <span className="sk" style={{ width: 28, height: 28, borderRadius: '50%' }} />
          <span className="sk sp" />
          <span className="sk" style={{ width: 90 }} />
        </div>
      ))}
    </div>
  </div>
)

export default V2AdminDashboardLoading
