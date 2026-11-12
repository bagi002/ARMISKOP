import { useMemo, useState } from 'react';
import useDecorEditorTools from '../../hooks/useDecorEditorTools';
import { buildMapDecor, createHexGrid } from '../../utils/mapEngine.js';
import { buildMapScene } from '../../utils/mapRenderer/mapScene.js';
import CanvasMapFrame from './CanvasMapFrame';
import DecorEditorPanel, { DECOR_TOOLS } from './DecorEditorPanel';

// Editor slojeva detalja vidi sume, rijeke i puteve i pri pregledu cijele mape.
const EDITOR_LAYER_RATIO = 5;

// Korak "Detalji mape" pri kreiranju (REQ-SW-343, REQ-SW-344): parametri i rucno uredjivanje rijeka,
// jezera, suma i puteva na istom Canvas rendereru kao glavna mapa.
function DecorEditorStep({ result, mapSeed, colorOf, nameOf, cityMarkers, editor }) {
  const [toolKey, setToolKey] = useState('select');
  const [brushSize, setBrushSize] = useState(2);
  const [lakeSize, setLakeSize] = useState(1);
  const [selectedKey, setSelectedKey] = useState(null);
  const map = useMemo(
    () => (result ? { seed: mapSeed, cols: result.cols, rows: result.rows, landCells: result.cells } : null),
    [mapSeed, result]
  );
  const grid = useMemo(() => (map ? createHexGrid(map.cols, map.rows) : null), [map]);
  const decor = useMemo(() => (map ? buildMapDecor(map, cityMarkers, editor.settings) : null), [map, cityMarkers, editor.settings]);
  const scene = useMemo(() => {
    if (!map || !decor) return null;
    const model = {
      viewBox: result.viewBox,
      silhouette: result.silhouette,
      paths: result.paths,
      labels: result.labels,
      hatchPairs: [],
      hatchPaths: [],
      owners: result.keys.map(String)
    };
    return buildMapScene({ map, model, decor, cityMarkers, colorOf, nameOf });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, decor, cityMarkers, result]);
  const tools = useDecorEditorTools({
    decor: decor ?? { rivers: [], lakes: [], roads: [] },
    editor,
    toolKey,
    brushSize,
    lakeSize,
    landCells: map?.landCells ?? [],
    grid,
    cityMarkers,
    selectedKey,
    onSelect: setSelectedKey
  });

  if (!scene) return <div className="map-frame map-frame-loading"><p>Generisem kontinent...</p></div>;
  const hint = DECOR_TOOLS.find((tool) => tool.key === toolKey)?.hint;

  return (
    <div className="decor-editor-step">
      <DecorEditorPanel
        editor={editor}
        toolKey={toolKey}
        onToolChange={setToolKey}
        brushSize={brushSize}
        onBrushSizeChange={setBrushSize}
        lakeSize={lakeSize}
        onLakeSizeChange={setLakeSize}
        selectedRiver={tools.selectedRiver}
        onSelect={setSelectedKey}
      />
      <CanvasMapFrame
        scene={scene}
        fitKey={`${map.seed}|${map.landCells.length}`}
        className="decor-editor-map"
        ariaLabel="Uredjivanje detalja mape"
        tool={tools.tool}
        overlay={tools.overlay}
        minLayerRatio={EDITOR_LAYER_RATIO}
        hint={tools.pendingCity ? `Put iz grada ${tools.pendingCity.name}: klikni drugi grad.` : hint}
      />
    </div>
  );
}

export default DecorEditorStep;
