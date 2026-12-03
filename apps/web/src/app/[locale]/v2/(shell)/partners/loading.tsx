/** First load of Partners: the tabs, search, chips and rows in skeleton bars (ADR 0014). */
const V2PartnersLoading = () => (
  <div className="page" aria-busy>
    <div className="sk" style={{ height: 36, width: 220 }} />
    <div className="sk" style={{ height: 32, width: 240 }} />
    <div className="sk" style={{ height: 44, width: 560, maxWidth: '100%' }} />
    <div className="sk" style={{ height: 40, width: 420, maxWidth: '100%' }} />
    <div className="lst">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="lr">
          <span className="sk" style={{ width: 40, height: 40, borderRadius: 10 }} />
          <span className="col sp" style={{ gap: 6 }}>
            <span className="sk" style={{ width: 220 }} />
            <span className="sk" style={{ width: 160 }} />
          </span>
          <span className="sk" style={{ width: 110 }} />
        </div>
      ))}
    </div>
  </div>
)

export default V2PartnersLoading
