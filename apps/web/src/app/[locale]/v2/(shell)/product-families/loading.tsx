/** First load of the product families list: the design's layout in skeleton bars (ADR 0014). */
const V2ProductFamiliesLoading = () => (
  <div className="page" aria-busy>
    <div className="sk" style={{ height: 36, width: 300 }} />
    <div className="sk" style={{ height: 32, width: 240 }} />
    <div className="sk" style={{ height: 44 }} />
    <div className="lst">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="lr">
          <span className="th" />
          <span className="col sp" style={{ gap: 6 }}>
            <span className="sk" style={{ width: 260 }} />
            <span className="sk" style={{ width: 180 }} />
          </span>
          <span className="sk" style={{ width: 120 }} />
          <span className="sk" style={{ width: 170 }} />
        </div>
      ))}
    </div>
  </div>
)

export default V2ProductFamiliesLoading
