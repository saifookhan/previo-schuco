/** First load of Settings → Company: the design's sections in skeleton bars (ADR 0014). */
const V2CompanyLoading = () => (
  <div className="page" aria-busy>
    <div className="sk" style={{ height: 36, width: 200 }} />
    <div className="sk" style={{ height: 32, width: 360 }} />
    {Array.from({ length: 3 }, (_, i) => (
      <div key={i} className="sec" style={i === 0 ? { borderTop: 0 } : undefined}>
        <div className="col" style={{ gap: 8 }}>
          <span className="sk" style={{ width: 160 }} />
          <span className="sk" style={{ width: 220 }} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          {Array.from({ length: 4 }, (_, j) => (
            <span key={j} className="sk" style={{ height: 40 }} />
          ))}
        </div>
      </div>
    ))}
  </div>
)

export default V2CompanyLoading
