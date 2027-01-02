import { GamePanel } from '../ui';

// Isti oblik detalja za fabriku i univerzitet (REQ-SW-1581): glavna odluka (jedno ulaganje sa ishodom) lijevo, stanje i
// inženjeri desno, a ispod njih objašnjenja na zahtjev. Razvojna kompanija (#1181) i naučni centar (#1180) popunjavaju iste dijelove.
function CityAssetDetail({ label, className = '', header, notes, investment, extra = null, state, staff, explanations = [] }) {
  return (
    <GamePanel as="article" className={`asset-detail ks-city-detail ${className}`.trim()} aria-label={label}>
      <header className="ks-city-detail-head">{header}</header>
      {notes}
      <div className="ks-city-detail-cols">
        <div>
          <section aria-label="Ulaganje">
            <h3>Ulaganje</h3>
            {investment}
          </section>
          {extra}
        </div>
        <div>
          <section aria-label="Stanje">
            <h3>Stanje</h3>
            {state}
          </section>
          {staff}
          {explanations.map((item) => (
            <details key={item.title} className="ks-city-explain">
              <summary>{item.title}</summary>
              {item.body}
            </details>
          ))}
        </div>
      </div>
    </GamePanel>
  );
}

export default CityAssetDetail;
