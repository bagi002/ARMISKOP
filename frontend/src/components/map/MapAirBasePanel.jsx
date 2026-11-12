import { AIR_BASE_COST_LABEL } from '../../utils/airBaseUi';

// Plutajuci panel izgradnje vazduhoplovne baze (REQ-SW-357).
function MapAirBasePanel({ builder }) {
  if (!builder.isActive) return null;
  return (
    <aside className="map-unit-panel map-air-base-panel" aria-label="Nova vazduhoplovna baza">
      <header>
        <div>
          <strong>Nova vazduhoplovna baza</strong>
          <span className="muted-text">{AIR_BASE_COST_LABEL}</span>
        </div>
        <button type="button" className="button ghost" onClick={builder.cancel} aria-label="Zatvori">✕</button>
      </header>
      {builder.site ? (
        <>
          <p>Lokacija: celija {builder.site.cell} · {builder.site.stateName}</p>
          <div className="map-unit-orders">
            <button type="button" className="active" disabled={builder.isBusy} onClick={builder.confirm}>Izgradi bazu</button>
            <button type="button" disabled={builder.isBusy} onClick={builder.cancel}>Odustani</button>
          </div>
        </>
      ) : <p className="muted-text">Klikni celiju svoje drzave van grada. Svaki grad je vec baza.</p>}
      {builder.message ? <p className="form-message error">{builder.message}</p> : null}
    </aside>
  );
}

export default MapAirBasePanel;
