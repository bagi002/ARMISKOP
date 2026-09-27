import { useMemo } from 'react';
import useSimulationMapRecord from '../hooks/useSimulationMapRecord';
import { buildPeaceMapContext } from '../utils/peaceTerritoryUi';
import { buildPeaceOverlayPaths } from '../utils/peaceTerritorySelectionUi';
import { collectAgreementCells } from '../utils/peaceAgreementHistoryUi';
import PeaceTerritoryMap from './map/PeaceTerritoryMap';
import WarModalShell from './WarModalShell';

// Celije koje je sporazum promenio, istaknute na trenutnoj mapi (REQ-SW-137).
function PeaceAgreementMapDialog({ simulationId, agreement, onClose }) {
  const { status, record } = useSimulationMapRecord(simulationId);
  const context = useMemo(() => buildPeaceMapContext(record), [record]);
  const cells = collectAgreementCells(agreement);
  const legend = Object.keys(cells).filter((key) => cells[key].length > 0);

  return (
    <WarModalShell kicker="Mirovni sporazum" title={agreement.name} titleId="peace-agreement-map-title" isBusy={false} onClose={onClose}
      className="peace-agreement-map-dialog">
      {status === 'loading' ? <p className="muted-text">Ucitavanje mape...</p> : null}
      {status === 'none' ? <p className="muted-text">Simulacija nema mapu.</p> : null}
      {status === 'error' ? <p className="form-message error">Mapa nije ucitana.</p> : null}
      {status === 'ready' && context ? (
        <>
          <PeaceTerritoryMap
            record={record}
            overlay={buildPeaceOverlayPaths(context, { highlight: cells })}
            legend={legend}
            ariaLabel="Teritorijalne promene sporazuma"
          />
          {legend.length === 0 ? <p className="muted-text">Za ovaj sporazum nema zapisa celija (stariji sporazum ili bez promene teritorije).</p> : null}
          <p className="muted-text">Mapa prikazuje danasnje granice; istaknute su celije koje je sporazum promenio.</p>
        </>
      ) : null}
    </WarModalShell>
  );
}

export default PeaceAgreementMapDialog;
