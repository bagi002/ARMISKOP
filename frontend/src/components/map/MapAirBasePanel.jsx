import { AIR_BASE_COST_LABEL } from '../../utils/airBaseUi';
import { GameButton } from '../ui';
import MapDetailPanel from './MapDetailPanel';

// Panel izgradnje vazduhoplovne baze (REQ-SW-357) u desnom detalju mape (REQ-SW-955).
function MapAirBasePanel({ builder }) {
  if (!builder.isActive) return null;
  return (
    <MapDetailPanel military className="map-unit-panel" label="Nova vazduhoplovna baza" title="Nova vazduhoplovna baza" eyebrow={AIR_BASE_COST_LABEL} onClose={builder.cancel}>
      {builder.site ? (
        <>
          <p>Lokacija: ćelija {builder.site.cell} · {builder.site.stateName}</p>
          <div className="map-unit-orders">
            <GameButton variant="primary" size="small" busy={builder.isBusy} busyLabel="Gradnja…" onClick={builder.confirm}>Izgradi bazu</GameButton>
            <GameButton variant="ghost" size="small" disabled={builder.isBusy} onClick={builder.cancel}>Odustani</GameButton>
          </div>
        </>
      ) : <p className="muted-text">Klikni ćeliju svoje države van grada. Svaki grad je već baza.</p>}
      {builder.message ? <p className="form-message error" role="alert">{builder.message}</p> : null}
    </MapDetailPanel>
  );
}

export default MapAirBasePanel;
