import { AIR_BASE_COST_LABEL } from '../../utils/airBaseUi';
import { GameButton } from '../ui';


// Plutajuci panel izgradnje vazduhoplovne baze (REQ-SW-357).
function MapAirBasePanel({ builder }) {
  if (!builder.isActive) return null;
  return (
    <aside className="map-unit-panel map-air-base-panel map-float-panel ui-panel is-chamfered" aria-label="Nova vazduhoplovna baza">
      <header>
        <div>
          <strong>Nova vazduhoplovna baza</strong>
          <span className="muted-text">{AIR_BASE_COST_LABEL}</span>
        </div>
        <GameButton variant="ghost" onClick={builder.cancel} aria-label="Zatvori">✕</GameButton>
      </header>
      {builder.site ? (
        <>
          <p>Lokacija: celija {builder.site.cell} · {builder.site.stateName}</p>
          <div className="map-unit-orders">
            <GameButton variant="primary" disabled={builder.isBusy} onClick={builder.confirm}>Izgradi bazu</GameButton>
            <GameButton variant="ghost" disabled={builder.isBusy} onClick={builder.cancel}>Odustani</GameButton>
          </div>
        </>
      ) : <p className="muted-text">Klikni celiju svoje drzave van grada. Svaki grad je vec baza.</p>}
      {builder.message ? <p className="form-message error">{builder.message}</p> : null}
    </aside>
  );
}

export default MapAirBasePanel;
