/** First load of Settings → Users: the design's layout in skeleton bars (ADR 0014). */
const V2UsersLoading = () => (
  <div className="page" aria-busy>
    <div className="sk" style={{ height: 36, width: 200 }} />
    <div className="sk" style={{ height: 32, width: 360 }} />
    <div className="sk" style={{ height: 40, width: 480 }} />
    <div className="lst">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="lr">
          <span className="sk" style={{ width: 40, height: 40, borderRadius: '50%' }} />
          <span className="col sp" style={{ gap: 6 }}>
            <span className="sk" style={{ width: 200 }} />
            <span className="sk" style={{ width: 240 }} />
          </span>
          <span className="sk" style={{ width: 120 }} />
          <span className="sk" style={{ width: 160 }} />
        </div>
      ))}
    </div>
  </div>
)

export default V2UsersLoading
