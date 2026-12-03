/** First load of Admin → Users: tabs, filters and rows in skeleton bars (ADR 0014). */
const V2AdminUsersLoading = () => (
  <div className="page" aria-busy>
    <div className="sk" style={{ height: 36, width: 160 }} />
    <div className="sk" style={{ height: 32, width: 320 }} />
    <div className="sk" style={{ height: 44, width: 520 }} />
    <div className="lst">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="lr">
          <span className="sk" style={{ width: 40, height: 40, borderRadius: '50%' }} />
          <span className="sk sp" />
          <span className="sk" style={{ width: 160 }} />
          <span className="sk" style={{ width: 120 }} />
          <span className="sk" style={{ width: 90 }} />
        </div>
      ))}
    </div>
  </div>
)

export default V2AdminUsersLoading
