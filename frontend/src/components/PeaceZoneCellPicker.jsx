import { useState } from 'react';
import useMapBrushStroke from '../hooks/useMapBrushStroke';
import { formatTerritory } from '../utils/simulationWarsUi';
import { BRUSH_OPTIONS, brushOutlinePolygons } from '../utils/peaceMapBrushUi';
import { applyBrushSelection, buildPeaceOverlayPaths } from '../utils/peaceTerritorySelectionUi';
import { PEACE_CLAUSE_LIMITS } from '../../../shared/peace/peaceClauseCatalog.js';
import PeaceMapToolbar from './PeaceMapToolbar';
import PeaceTerritoryMap from './map/PeaceTerritoryMap';
import { GameButton } from './ui';


const BRUSH_MODES = [['add', 'Dodaj'], ['remove', 'Ukloni'], ['pan', 'Pomjeri mapu']];

// Demilitarizovana zona (REQ-SW-145, REQ-SW-147): cetkom se oznacavaju celije kopna na mapi
// posle sporazuma; vec aktivne zone iz ranijih sporazuma su prikazane radi orijentacije.
function PeaceZoneCellPicker({ draft, update, territoryMap, isBusy }) {
  const [brush, setBrush] = useState(2);
  const [brushMode, setBrushMode] = useState('add');
  const { context, record } = territoryMap.map;
  const selection = draft.mapLocals ?? [];
  const maxCells = PEACE_CLAUSE_LIMITS.zoneCells.max;

  const stroke = useMapBrushStroke({
    context,
    radius: brush,
    enabled: !isBusy && brushMode !== 'pan',
    value: selection,
    onChange: (locals) => update('mapLocals', locals.slice(0, maxCells)),
    applyStroke: (base, locals) => applyBrushSelection({ context, selection: base, locals, mode: brushMode, isAllowed: () => true })
  });
  const existingCells = (record.demilitarizedZones ?? []).flatMap((zone) => zone.cells);

  return (
    <div className="peace-transfer-picker">
      <PeaceMapToolbar
        groups={[
          { label: 'Četka', options: BRUSH_MODES, value: brushMode, onChange: setBrushMode, disabled: isBusy },
          { label: 'Veličina', options: BRUSH_OPTIONS, value: brush, onChange: setBrush, disabled: isBusy || brushMode === 'pan' }
        ]}
        canUndo={stroke.canUndo && !isBusy}
        onUndo={stroke.undo}
      >
        <GameButton variant="ghost" onClick={() => stroke.recordChange([])} disabled={isBusy || selection.length === 0}>
          Očisti zonu
        </GameButton>
      </PeaceMapToolbar>
      <PeaceTerritoryMap
        record={record}
        holders={territoryMap.holders}
        officials={territoryMap.officials}
        overlay={buildPeaceOverlayPaths(context, { highlight: { demilitarized: existingCells }, selection })}
        legend={existingCells.length > 0 ? ['selected', 'demilitarized'] : ['selected']}
        paint={stroke.paint}
        brushPolygons={brushOutlinePolygons(context, stroke.hoverLocals)}
        brushTone={brushMode}
        ariaLabel="Izbor demilitarizovane zone"
      />
      <p className="map-panel-status">
        {`Zona: ${selection.length} ćelija = ${formatTerritory(selection.length * context.map.cellKm2)} (najviše ${maxCells}). `}
        Prevuci preko mape da označiš zonu; Shift + prevlačenje pomjera mapu.
      </p>
    </div>
  );
}

export default PeaceZoneCellPicker;
