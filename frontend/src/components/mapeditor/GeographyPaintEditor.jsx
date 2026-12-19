import { useMemo, useState } from 'react';
import useGeographyBrush from '../../hooks/useGeographyBrush';
import useMapViewport from '../../hooks/useMapViewport';
import { cellOutlines } from '../../utils/geographyEditUi';
import MapPoliticalLayer from '../map/MapPoliticalLayer';
import MapSvgFrame from '../map/MapSvgFrame';
import { useConfirm } from '../ui';
import GeographyPaintPanel from './GeographyPaintPanel';

function handleShortcut(event, actions) {
  if (!(event.ctrlKey || event.metaKey)) return;
  const key = event.key.toLowerCase();
  if (key === 'z' && !event.shiftKey) actions.undo();
  else if (key === 'y' || (key === 'z' && event.shiftKey)) actions.redo();
  else return;
  event.preventDefault();
}

// Ručna geografija u koraku "Raspored" (REQ-SW-594): četkom se crtaju granice, kopno i more nad ćelijama;
// Shift + prevlačenje pomjera mapu, točkić zumira. Površine država se same računaju iz ćelija.
function GeographyPaintEditor({ draft }) {
  const { editor, entries, groups, geography } = draft;
  const { result } = editor;
  const confirm = useConfirm();
  const groupKeys = useMemo(() => new Set(groups.map((group) => group.key)), [groups]);
  const territories = useMemo(() => entries.filter((entry) => !groupKeys.has(entry.key)), [entries, groupKeys]);
  const [mode, setMode] = useState('assign');
  const [radius, setRadius] = useState(1);
  const [chosenKey, setChosenKey] = useState(null);
  const activeKey = territories.some((entry) => entry.key === chosenKey) ? chosenKey : territories[0]?.key ?? null;
  const viewport = useMapViewport(result?.viewBox ?? null, `geo|${geography.cols}x${geography.rows}`);
  const colorOf = (key) => editor.state.colors[key] ?? '#6b7a74';
  const nameOf = (key) => entries.find((entry) => entry.key === key)?.name ?? '';
  const brush = useGeographyBrush({ geography, mode, radius, activeKey, onApply: editor.actions.setGeography });
  const strokeFill = mode === 'sea' ? 'var(--ui-blue-deep)' : colorOf(activeKey);

  const release = async () => {
    const approved = await confirm({
      title: 'Vratiti generisani kontinent?',
      message: 'Ručno nacrtane granice, kopno i more se odbacuju i kontinent se ponovo generiše iz površina država.',
      confirmLabel: 'Vrati generator', tone: 'red'
    });
    if (approved) draft.releaseGeography();
  };

  return (
    <div className="geo-editor" tabIndex={-1} onKeyDown={(event) => handleShortcut(event, editor.actions)}>
      <div className="geo-main">
        {result ? (
          <MapSvgFrame
            viewport={viewport}
            className="map-layout-frame geo-frame"
            ariaLabel="Ručna geografija mape"
            paint={activeKey || mode === 'sea' ? brush.paint : null}
            overlay={<p className="map-frame-hint">Crtaj lijevim dugmetom · Shift + prevlačenje pomjera mapu · točkić miša za zum</p>}
          >
            <MapPoliticalLayer unitsPerPixel={viewport.unitsPerPixel} silhouette={result.silhouette} paths={result.paths}
              labels={result.labels} colorOf={colorOf} nameOf={nameOf} highlightKey={activeKey} onHover={() => {}} />
            <g className="geo-stroke" style={{ '--geo-stroke-fill': strokeFill }}>
              {cellOutlines(geography, brush.strokeCells).map((cell) => <polygon key={cell.cell} points={cell.points} />)}
            </g>
            <g className={`geo-hover is-${mode}`}>
              {cellOutlines(geography, brush.hoverCells).map((cell) => <polygon key={cell.cell} points={cell.points} />)}
            </g>
          </MapSvgFrame>
        ) : (
          <div className="map-frame map-frame-loading"><p>{editor.error || 'Crtam mapu…'}</p></div>
        )}
        <p className="geo-status" role="status" aria-live="polite">
          {editor.isComputing ? 'Računam granice…' : `${geography.landCells.length.toLocaleString('sr-RS')} ćelija kopna · 1 ćelija = 100 km²`}
        </p>
      </div>
      <GeographyPaintPanel territories={territories} colorOf={colorOf} activeKey={activeKey} onSelect={setChosenKey}
        mode={mode} onMode={setMode} radius={radius} onRadius={setRadius} editor={editor} onRelease={release} />
    </div>
  );
}

export default GeographyPaintEditor;
