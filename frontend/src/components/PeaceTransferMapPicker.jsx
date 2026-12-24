import { useState } from 'react';
import useMapBrushStroke from '../hooks/useMapBrushStroke';
import { formatTerritory } from '../utils/simulationWarsUi';
import { simulateClauseTransfers } from '../utils/peaceTerritoryBalanceUi';
import { BRUSH_OPTIONS, brushOutlinePolygons } from '../utils/peaceMapBrushUi';
import { applyBrushSelection, buildPeaceOverlayPaths, describeSelectionError } from '../utils/peaceTerritorySelectionUi';
import PeaceMapToolbar from './PeaceMapToolbar';
import PeaceTerritoryMap from './map/PeaceTerritoryMap';
import { GameButton } from './ui';


const MODES = [['border', 'Duž granice (km²)'], ['cells', 'Ćelije na mapi']];
const BRUSH_MODES = [['add', 'Dodaj'], ['remove', 'Ukloni'], ['pan', 'Pomjeri mapu']];

// Korekcija teritorije na mapi (REQ-SW-135/136, REQ-SW-147): "duz granice" bira tacku za km2 iznos,
// "celije na mapi" dodaje ili uklanja celije davaoca prevlacenjem cetke.
function PeaceTransferMapPicker({ draft, update, map, holders, officials, reserved, participants, fromStateId, toStateId, clauseLocals, isBusy }) {
  const [brush, setBrush] = useState(1);
  const [brushMode, setBrushMode] = useState('add');
  const { context, record } = map;
  const isCells = draft.selectionMode === 'cells';
  const selection = draft.mapLocals ?? [];
  const cellKm2 = context.map.cellKm2;
  const hasActors = Boolean(fromStateId && toStateId);

  const stroke = useMapBrushStroke({
    context,
    radius: brush,
    enabled: !isBusy && isCells && hasActors && brushMode !== 'pan',
    value: selection,
    onChange: (locals) => update('mapLocals', locals),
    applyStroke: (base, locals) => applyBrushSelection({ context, holders, reserved, selection: base, locals, donorStateId: fromStateId, mode: brushMode })
  });

  const handleBorderClick = (point) => {
    if (hasActors) update('mapAnchor', { x: point.x, y: point.y });
  };
  const borderPreview = !isCells && hasActors && Number(draft.amountKm2) > 0
    ? simulateClauseTransfers({ context, holders, officials: officials ?? context.officials, clauses: [draft], participants }).moves[0]?.locals ?? []
    : [];
  const preview = isCells ? selection : borderPreview;
  const error = isCells && selection.length > 0 ? describeSelectionError(context, { holders, reserved, fromStateId, toStateId, locals: selection }) : '';

  return (
    <div className="peace-transfer-picker">
      <PeaceMapToolbar
        groups={[
          { label: 'Način', options: MODES, value: draft.selectionMode, onChange: (mode) => update('selectionMode', mode), disabled: isBusy },
          ...(isCells ? [
            { label: 'Četka', options: BRUSH_MODES, value: brushMode, onChange: setBrushMode, disabled: isBusy },
            { label: 'Veličina', options: BRUSH_OPTIONS, value: brush, onChange: setBrush, disabled: isBusy || brushMode === 'pan' }
          ] : [])
        ]}
        canUndo={isCells && stroke.canUndo && !isBusy}
        onUndo={isCells ? stroke.undo : null}
      >
        {isCells ? (
          <GameButton variant="ghost" onClick={() => stroke.recordChange([])} disabled={isBusy || selection.length === 0}>
            Očisti izbor
          </GameButton>
        ) : null}
      </PeaceMapToolbar>
      {!hasActors ? <p className="so-note">Izaberi davaoca i primaoca da bi birao teritoriju na mapi.</p> : null}
      <PeaceTerritoryMap
        record={record}
        holders={holders}
        officials={officials ?? null}
        overlay={buildPeaceOverlayPaths(context, { clauseLocals, selection: preview })}
        stateLegendIds={[fromStateId, toStateId].filter(Boolean)}
        involvedStateIds={[fromStateId, toStateId].filter(Boolean)}
        legend={['selected', 'transfer']}
        onMapClick={isBusy || isCells ? null : handleBorderClick}
        paint={stroke.paint}
        brushPolygons={brushOutlinePolygons(context, stroke.hoverLocals)}
        brushTone={brushMode}
        anchorPoint={!isCells ? draft.mapAnchor : null}
        ariaLabel="Izbor teritorije za korekciju"
      />
      <p className={`map-panel-status ${error ? 'warn' : ''}`}>
        {isCells
          ? error || `Izabrano ${selection.length} ćelija = ${formatTerritory(selection.length * cellKm2)}. Prevuci preko teritorije davaoca; Shift + prevlačenje pomjera mapu.`
          : preview.length > 0
            ? `Prelazi ${preview.length} ćelija ${draft.mapAnchor ? 'od izabrane tačke granice' : 'duž zajedničke granice'} (isti izbor kao na serveru). Klik na mapi mijenja tačku.`
            : 'Unesi km² i opciono klikni blizu zajedničke granice da odrediš odakle se teritorija prenosi.'}
      </p>
    </div>
  );
}

export default PeaceTransferMapPicker;
