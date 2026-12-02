/** First load of a product family: the design's layout in skeleton bars (ADR 0014). */
const V2FamilyLoading = () => (
  <div className="page" aria-busy>
    <div className="row" style={{ gap: 16 }}>
      <span className="th" style={{ width: 64, height: 64, borderRadius: 14 }} />
      <div className="col sp" style={{ gap: 8 }}>
        <div className="sk" style={{ height: 32, width: 320 }} />
        <div className="sk" style={{ width: 420 }} />
      </div>
    </div>
    <div className="sk" style={{ height: 32, width: 260 }} />
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 280px', gap: 32 }}>
      <div className="lst">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="lr" style={{ minHeight: 56 }}>
            <span className="sk sp" />
            <span className="sk" style={{ width: 150 }} />
          </div>
        ))}
      </div>
      <div className="card" style={{ height: 200 }} />
    </div>
  </div>
)

export default V2FamilyLoading
