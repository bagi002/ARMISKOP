import { useMemo } from 'react';
import useSimulationMapRecord from '../../hooks/useSimulationMapRecord';
import { cellCenterX, cellCenterY, createHexGrid } from '../../utils/mapEngine.js';
import { buildMapUnitNodes } from '../../utils/mapUnitsUi';
import { buildRecordModel, buildRecordScene } from '../../utils/simulationMapSceneUi.js';
import CanvasMapFrame from './CanvasMapFrame';

const SURROUNDINGS_ZOOM = 5;

// Mapa okoline bitke susreta (REQ-SW-360): centar bitke, radijus i ucesnici istaknuti okvirom.
function BattleSurroundingsMap({ simulationId, centerCell, engagedGroupIds }) {
  const { status, record, error } = useSimulationMapRecord(simulationId);
  const nodes = useMemo(() => (record?.map ? buildMapUnitNodes(record.map, record.units ?? [], record.states) : []), [record]);
  const scene = useMemo(() => (record?.map ? buildRecordScene({ record, model: buildRecordModel(record), units: nodes }) : null), [record, nodes]);
  const focus = useMemo(() => {
    if (!record?.map) return null;
    const grid = createHexGrid(record.map.cols, record.map.rows);
    return { key: `battle-${centerCell}`, x: cellCenterX(grid, centerCell), y: cellCenterY(grid, centerCell), zoomRatio: SURROUNDINGS_ZOOM };
  }, [record, centerCell]);
  const selected = useMemo(() => new Set(engagedGroupIds), [engagedGroupIds]);

  if (status === 'loading') return <p className="muted-text">Ucitavanje mape okoline...</p>;
  if (status === 'error') return <p className="form-message error">{error}</p>;
  if (!scene) return null;
  return (
    <section className="panel-card battle-surroundings">
      <header>
        <h3>Okolina bitke</h3>
        <span className="muted-text">Ucesnici su oznaceni svijetlim okvirom; crveni krug je radijus bitke.</span>
      </header>
      <CanvasMapFrame
        scene={scene}
        fitKey={`${record.map.seed}|battle`}
        className="battle-surroundings-frame"
        ariaLabel="Mapa okoline bitke"
        selectedUnitIds={selected}
        focus={focus}
      />
    </section>
  );
}

export default BattleSurroundingsMap;
