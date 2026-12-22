import { useState } from 'react';
import useMapUnitOrganization from '../../hooks/useMapUnitOrganization';
import { formatKm } from '../../utils/armyFormationPositionsUi';

// Prebacivanje izabranih jedinica u drugu ili novu formaciju bez napuštanja mape (REQ-SW-1363).
function MapUnitOrganization({ simulationId, armyId, units }) {
  const [isOpen, setOpen] = useState(false);
  const [targetId, setTargetId] = useState('');
  const { isLoading, error, roots, targets, move, create } = useMapUnitOrganization({ simulationId, armyId, units, isOpen });
  const allowed = targets.filter((target) => !target.error);
  const chosen = allowed.some((target) => String(target.id) === targetId) ? targetId : '';
  return (
    <details className="map-unit-organization" open={isOpen} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Promijeni sastav</summary>
      {isLoading ? <p className="muted-text">Učitavanje vojske…</p> : null}
      {error ? <p className="form-message error" role="alert">{error}</p> : null}
      {roots.length ? (
        <>
          <div className="map-unit-orders">
            <select value={chosen} onChange={(event) => setTargetId(event.target.value)} aria-label="Formacija u koju izbor prelazi">
              <option value="">Prebaci u formaciju…</option>
              {allowed.map((target) => <option key={target.id} value={target.id}>{target.name}{target.km === null ? '' : ` · ${formatKm(target.km)}`}</option>)}
            </select>
            <button type="button" disabled={units.isBusy || !chosen} onClick={() => move(chosen)}>Prebaci</button>
            <button type="button" disabled={units.isBusy} onClick={create} title="Napravi formaciju i prebaci izabrane jedinice u nju">Nova formacija od izbora</button>
          </div>
          <p className="muted-text">Jedinice ostaju gdje jesu; mijenja se samo kojoj formaciji pripadaju.</p>
        </>
      ) : null}
    </details>
  );
}

export default MapUnitOrganization;
