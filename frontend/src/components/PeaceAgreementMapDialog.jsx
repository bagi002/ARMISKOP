import { useMemo } from 'react';
import useSimulationMapRecord from '../hooks/useSimulationMapRecord';
import { buildPeaceMapContext } from '../utils/peaceTerritoryUi';
import { buildPeaceOverlayPaths } from '../utils/peaceTerritorySelectionUi';
import { collectAgreementCells } from '../utils/peaceAgreementHistoryUi';
import PeaceTerritoryMap from './map/PeaceTerritoryMap';
import WarModalShell from './WarModalShell';
import LoadingState from './ui/LoadingState';

// Celije koje je sporazum promenio, istaknute na trenutnoj mapi (REQ-SW-137).
function PeaceAgreementMapDialog({ simulationId, agreement, onClose }) {
  const { status, record } = useSimulationMapRecord(simulationId);
  const context = useMemo(() => buildPeaceMapContext(record), [record]);
  const cells = collectAgreementCells(agreement);
  const legend = Object.keys(cells).filter((key) => cells[key].length > 0);

  return (
    <WarModalShell kicker="Mirovni sporazum" title={agreement.name} isBusy={false} onClose={onClose}
      className="peace-agreement-map-dialog">
      {status === 'loading' ? <LoadingState message="Učitavanje mape…" /> : null}
      {status === 'none' ? <p className="ui-muted">Simulacija nema mapu.</p> : null}
      {status === 'error' ? <p className="so-note is-error" role="alert">Mapa nije učitana.</p> : null}
      {status === 'ready' && context ? (
        <>
          <PeaceTerritoryMap
            record={record}
            overlay={buildPeaceOverlayPaths(context, { highlight: cells })}
            legend={legend}
            ariaLabel="Teritorijalne promjene sporazuma"
          />
          {legend.length === 0 ? <p className="ui-muted">Za ovaj sporazum nema zapisa ćelija (stariji sporazum ili bez promjene teritorije).</p> : null}
          <p className="ui-muted">Mapa prikazuje današnje granice; istaknute su ćelije koje je sporazum promijenio.</p>
        </>
      ) : null}
    </WarModalShell>
  );
}

export default PeaceAgreementMapDialog;
