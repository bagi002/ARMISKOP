import { useState } from 'react';
import useMapBrushStroke from '../hooks/useMapBrushStroke';
import { formatTerritory } from '../utils/simulationWarsUi';
import { BRUSH_OPTIONS, brushOutlinePolygons } from '../utils/peaceMapBrushUi';
import { applyBrushSelection, buildPeaceOverlayPaths, describeRestorationError } from '../utils/peaceTerritorySelectionUi';
import PeaceMapToolbar from './PeaceMapToolbar';
import PeaceTerritoryMap from './map/PeaceTerritoryMap';
import { GameButton } from './ui';


const BRUSH_MODES = [['add', 'Dodaj'], ['remove', 'Ukloni'], ['pan', 'Pomjeri mapu']];

// Obnova drzave (REQ-SW-221): cetkom se biraju celije davaoca koje cine jednu povezanu celinu.
function PeaceRestorationMapPicker({ draft, update, territoryMap, donorStateId, isBusy }) {
  const [brush, setBrush] = useState(1);
  const [brushMode, setBrushMode] = useState('add');
  const { context, record } = territoryMap.map;
  const { holders, reserved } = territoryMap;
  const selection = draft.mapLocals ?? [];

  const stroke = useMapBrushStroke({
    context,
    radius: brush,
    enabled: !isBusy && Boolean(donorStateId) && brushMode !== 'pan',
    value: selection,
    onChange: (locals) => update('mapLocals', locals),
    applyStroke: (base, locals) => applyBrushSelection({ context, holders, reserved, selection: base, locals, donorStateId, mode: brushMode })
  });
  const error = selection.length > 0 ? describeRestorationError(context, { holders, reserved, fromStateId: donorStateId, locals: selection }) : '';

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
          Očisti izbor
        </GameButton>
      </PeaceMapToolbar>
      {!donorStateId ? <p className="so-note">Izaberi davaoca da bi birao teritoriju na mapi.</p> : null}
      <PeaceTerritoryMap
        record={record}
        holders={holders}
        officials={territoryMap.officials}
        overlay={buildPeaceOverlayPaths(context, { clauseLocals: territoryMap.clauseLocals, selection })}
        stateLegendIds={donorStateId ? [donorStateId] : []}
        involvedStateIds={donorStateId ? [donorStateId] : []}
        legend={['selected', 'transfer']}
        paint={stroke.paint}
        brushPolygons={brushOutlinePolygons(context, stroke.hoverLocals)}
        brushTone={brushMode}
        ariaLabel="Izbor teritorije obnovljene države"
      />
      <p className={`map-panel-status ${error ? 'warn' : ''}`}>
        {error || `Izabrano ${selection.length} ćelija = ${formatTerritory(selection.length * context.map.cellKm2)}. `
          + 'Prevuci preko teritorije davaoca; ćelije moraju ciniti jednu cjelinu. Shift + prevlačenje pomjera mapu.'}
      </p>
    </div>
  );
}

export default PeaceRestorationMapPicker;
