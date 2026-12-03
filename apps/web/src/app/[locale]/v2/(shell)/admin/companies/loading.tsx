/** First load of Admin → Companies: the tab, filters and rows in skeleton bars (ADR 0014). */
const V2AdminCompaniesLoading = () => (
  <div className="page" aria-busy>
    <div className="sk" style={{ height: 36, width: 200 }} />
    <div className="sk" style={{ height: 32, width: 240 }} />
    <div className="sk" style={{ height: 44, width: 480 }} />
    <div className="lst">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="lr">
          <span className="sk" style={{ width: 40, height: 40, borderRadius: 10 }} />
          <span className="sk sp" />
          <span className="sk" style={{ width: 200 }} />
          <span className="sk" style={{ width: 70 }} />
          <span className="sk" style={{ width: 36, height: 20, borderRadius: 999 }} />
        </div>
      ))}
    </div>
  </div>
)

export default V2AdminCompaniesLoading
