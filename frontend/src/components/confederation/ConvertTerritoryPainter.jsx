import { useMemo, useState } from 'react';
import useMapBrushStroke from '../../hooks/useMapBrushStroke';
import { applyBrushSelection } from '../../utils/peaceTerritorySelectionUi';
import { BRUSH_OPTIONS, brushOutlinePolygons } from '../../utils/peaceMapBrushUi';
import { formatTerritory } from '../../utils/simulationWarsUi';
import {
  assignedLocalCount,
  buildMemberOverlay,
  countHeldLocals,
  memberColors
} from '../../utils/convertConfederationUi';
import { nationalityColor } from '../../utils/nationalityUi.js';
import PeaceMapToolbar from '../PeaceMapToolbar';
import PeaceTerritoryMap from '../map/PeaceTerritoryMap';
import { GameButton } from '../ui';

const BRUSH_MODES = [['add', 'Dodaj'], ['remove', 'Ukloni'], ['pan', 'Pomjeri mapu']];

// Cetka po republikama za pretvaranje u KF (REQ-SW-690); opcioni etnicki sloj (REQ-SW-691).
function ConvertTerritoryPainter({
  record, context, stateId, baseColor, drafts, activeIndex, ethnicPreview, onEthnicPreview, onDraftsChange
}) {
  const [brush, setBrush] = useState(2);
  const [brushMode, setBrushMode] = useState('add');
  const heldCount = countHeldLocals(context, stateId);
  const colors = memberColors(baseColor, drafts.length);
  const allowed = useMemo(() => new Set(
    context.holders
      .map((holder, local) => (Number(holder) === Number(stateId) ? local : -1))
      .filter((local) => local >= 0)
  ), [context, stateId]);

  const activeLocals = drafts[activeIndex]?.locals ?? [];
  const stroke = useMapBrushStroke({
    context,
    radius: brush,
    enabled: Boolean(context) && brushMode !== 'pan' && activeIndex >= 0,
    value: activeLocals,
    onChange: (nextLocals) => {
      const claimed = new Set();
      drafts.forEach((draft, index) => {
        if (index === activeIndex) return;
        draft.locals.forEach((local) => claimed.add(local));
      });
      const cleaned = nextLocals.filter((local) => allowed.has(local) && !claimed.has(local));
      onDraftsChange(drafts.map((draft, index) => (
        index === activeIndex ? { ...draft, locals: cleaned } : draft
      )));
    },
    applyStroke: (base, locals) => applyBrushSelection({
      context,
      holders: context.holders,
      selection: base,
      locals,
      mode: brushMode,
      isAllowed: (local) => {
        if (!allowed.has(local)) return false;
        if (brushMode === 'remove') return true;
        return !drafts.some((draft, index) => index !== activeIndex && draft.locals.includes(local));
      }
    })
  });

  const memberOverlay = buildMemberOverlay(context, drafts, activeIndex, colors);
  const nationalityByKey = useMemo(() => new Map(
    (record.nationalities ?? []).map((entry, index) => [
      `n${entry.id}`,
      { name: entry.name, color: nationalityColor(entry, index) }
    ])
  ), [record.nationalities]);

  return (
    <div className="convert-territory-painter">
      <PeaceMapToolbar
        groups={[
          { label: 'Četka', options: BRUSH_MODES, value: brushMode, onChange: setBrushMode },
          { label: 'Veličina', options: BRUSH_OPTIONS, value: brush, onChange: setBrush, disabled: brushMode === 'pan' }
        ]}
        canUndo={stroke.canUndo}
        onUndo={stroke.undo}
      >
        <GameButton
          variant={ethnicPreview ? 'primary' : 'ghost'}
          onClick={() => onEthnicPreview(!ethnicPreview)}
          title="Prikaz većinskih nacionalnosti (Voronoi)"
        >
          Etnički sloj
        </GameButton>
        <GameButton
          variant="ghost"
          onClick={() => onDraftsChange(drafts.map((draft, index) => (
            index === activeIndex ? { ...draft, locals: [] } : draft
          )))}
          disabled={activeLocals.length === 0}
        >
          Očisti aktivnu
        </GameButton>
      </PeaceMapToolbar>

      <PeaceTerritoryMap
        record={record}
        holders={context.holders}
        officials={context.officials}
        mode={ethnicPreview ? 'nationalities' : 'states'}
        resolveColor={ethnicPreview
          ? ((key) => nationalityByKey.get(String(key))?.color ?? '#6b7a74')
          : null}
        resolveName={ethnicPreview
          ? ((key) => nationalityByKey.get(String(key))?.name ?? '')
          : null}
        overlay={memberOverlay.paths}
        overlayFills={memberOverlay.fills}
        legend={[]}
        paint={stroke.paint}
        brushPolygons={brushOutlinePolygons(context, stroke.hoverLocals)}
        brushTone={brushMode}
        ariaLabel="Podjela teritorije na republike"
        involvedStateIds={ethnicPreview ? [] : [stateId]}
      />

      <p className="map-panel-status">
        {`Dodijeljeno ${assignedLocalCount(drafts)} / ${heldCount} ćelija`}
        {context ? ` (${formatTerritory(assignedLocalCount(drafts) * context.map.cellKm2)} / ${formatTerritory(heldCount * context.map.cellKm2)}).` : '.'}
        {' '}Aktivna: {drafts[activeIndex]?.name?.trim() || `#${activeIndex + 1}`}.
      </p>
      <ul className="convert-member-swatches">
        {drafts.filter((draft) => draft.name.trim() || draft.locals.length).map((draft, index) => (
          <li key={draft.key}>
            <i style={{ background: colors[index] }} />
            {draft.name.trim() || `Republika ${index + 1}`}
            {' — '}
            {draft.locals.length} ćelija
          </li>
        ))}
      </ul>
    </div>
  );
}

export default ConvertTerritoryPainter;
