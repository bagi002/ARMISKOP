import { useMemo, useState } from 'react';
import useMapBrushStroke from '../hooks/useMapBrushStroke';
import { formatTerritory } from '../utils/simulationWarsUi';
import { findZoneAtLocal, toggleZoneDecision } from '../utils/peaceTerritoryUi';
import { buildChangedOverlay, paintZoneCells, resolveDisplayedHolders } from '../utils/peaceTerritoryMapUi';
import { BRUSH_OPTIONS, brushOutlinePolygons } from '../utils/peaceMapBrushUi';
import { buildPeaceOverlayPaths } from '../utils/peaceTerritorySelectionUi';
import PeaceMapToolbar from './PeaceMapToolbar';
import PeaceTerritoryMap from './map/PeaceTerritoryMap';

const TOOLS = [
  ['pan', 'Pomjeri mapu', 'Prevlačenje pomjera mapu; ništa se ne mijenja.'],
  ['zone', 'Cijela zona', 'Klik na okupacionu zonu prebacuje je između "vrati sve" i "zadrži sve".'],
  ['return', 'Vraća se', 'Prevuci preko ćelija zone koje se vraćaju zvaničnoj državi.'],
  ['keep', 'Ostaje držaocu', 'Prevuci preko ćelija zone koje zadržava držalac.'],
  ['clear', 'Neraspoređeno', 'Prevuci da ćelije vratiš u neraspoređeno (šrafirano).']
];
const TONE_BY_TOOL = { return: 'return', keep: 'keep', clear: 'remove', zone: 'zone' };

function describeHoveredZone(zone, nameOf, cellKm2) {
  if (!zone) return '';
  const parts = [`vraća se ${zone.returnLocals.length}`, `ostaje ${zone.annexLocals.length}`];
  if (zone.unassignedLocals?.length) parts.push(`neraspoređeno ${zone.unassignedLocals.length}`);
  return `${nameOf(zone.holderStateId)} drži teritoriju države ${nameOf(zone.officialStateId)}: ` +
    `${zone.locals.length} ćelija (${formatTerritory(zone.locals.length * cellKm2)}); ${parts.join(', ')}.`;
}

// Mapa koraka Teritorija (REQ-SW-136, REQ-SW-147): "Posle sporazuma" boji svaku celiju drzavom koja
// ce je drzati (srafura samo za nerasporedjeno). Cetka crta prevlacenjem, obris cetke prati kursor,
// a "Ponisti" (Ctrl+Z) vraca prethodni raspored.
function PeaceTerritoryMapEditor({ form, isBusy }) {
  const { map, projection, occupationDecisions, setOccupationDecisions, territoryMap, territoryBalance } = form;
  const [view, setView] = useState('after');
  const [tool, setTool] = useState('zone');
  const [brush, setBrush] = useState(1);
  const currentHolders = useMemo(() => resolveDisplayedHolders(map.record), [map.record]);
  const stateNameById = useMemo(() => new Map(map.record.states.map((state) => [Number(state.id), state.name])), [map.record.states]);
  const nameOf = (stateId) => stateNameById.get(Number(stateId)) ?? `#${stateId}`;
  const isAfter = view === 'after';
  const stateIds = territoryBalance.map((entry) => entry.stateId);
  const canEdit = !isBusy && projection.results.length > 0;

  const stroke = useMapBrushStroke({
    context: map.context,
    radius: tool === 'zone' ? 0 : brush,
    enabled: canEdit && tool !== 'pan',
    value: occupationDecisions,
    onChange: setOccupationDecisions,
    snapshot: projection.results,
    applyStroke: (base, locals, zones) => {
      if (tool === 'zone') {
        const zone = findZoneAtLocal(zones, locals[0]);
        return zone ? toggleZoneDecision(base, zone) : base;
      }
      return paintZoneCells({ context: map.context, decisions: base, zones, locals, mode: tool });
    }
  });

  const hoveredZone = findZoneAtLocal(projection.results, stroke.hoverLocals[0]);
  const overlay = isAfter
    ? buildChangedOverlay(map.context, currentHolders, territoryMap.holders)
    : buildPeaceOverlayPaths(map.context, { projection });
  const toolHint = TOOLS.find(([key]) => key === tool)?.[2] ?? '';

  return (
    <div className="peace-map-editor">
      <PeaceMapToolbar
        groups={[
          { label: 'Prikaz', options: [['after', 'Poslije sporazuma'], ['now', 'Sada i plan']], value: view, onChange: setView },
          { label: 'Alat', options: TOOLS.map(([key, text]) => [key, text]), value: tool, onChange: setTool, disabled: !canEdit },
          ...(['return', 'keep', 'clear'].includes(tool)
            ? [{ label: 'Veličina četke', options: BRUSH_OPTIONS, value: brush, onChange: setBrush, disabled: !canEdit }]
            : [])
        ]}
        canUndo={stroke.canUndo && !isBusy}
        onUndo={stroke.undo}
      />
      <PeaceTerritoryMap
        record={map.record}
        holders={isAfter ? territoryMap.holders : null}
        officials={isAfter ? territoryMap.officials : null}
        overlay={overlay}
        stateLegendIds={isAfter ? stateIds : []}
        involvedStateIds={stateIds}
        legend={isAfter ? ['changed', 'hatch'] : ['front', 'ally', 'annex', 'return']}
        paint={stroke.paint}
        brushPolygons={brushOutlinePolygons(map.context, stroke.hoverLocals)}
        brushTone={TONE_BY_TOOL[tool] ?? 'add'}
      />
      <p className="map-panel-status">
        {hoveredZone ? describeHoveredZone(hoveredZone, nameOf, map.context.map.cellKm2) : toolHint}
      </p>
      <p className="ui-muted peace-map-hint">
        Točkić mise zumira, Shift + prevlačenje (ili alat "Pomjeri mapu") pomjera mapu, Ctrl+Z poništava posljednju izmjenu na mapi.
      </p>
    </div>
  );
}

export default PeaceTerritoryMapEditor;
