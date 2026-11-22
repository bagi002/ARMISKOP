import { useMemo } from 'react';
import useSimulationMapRecord from '../../hooks/useSimulationMapRecord';
import { cellCenterX, cellCenterY, createHexGrid } from '../../utils/mapEngine.js';
import { buildMapUnitNodes } from '../../utils/mapUnitsUi';
import { buildRecordModel, buildRecordScene } from '../../utils/simulationMapSceneUi.js';
import CanvasMapFrame from './CanvasMapFrame';
import { GamePanel, LoadingState } from '../ui';

const SURROUNDINGS_ZOOM = 5;

// Mapa okoline bitke susreta (REQ-SW-360, REQ-SW-627): ista scena kao glavna mapa (ikonica bitke u bojama strana),
// centar bitke, radijus i ucesnici istaknuti okvirom; panel kita u ratnoj sobi.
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

  if (status === 'loading') return <LoadingState message="Ucitavanje mape okoline..." />;
  if (status === 'error') return <p className="so-note is-error" role="alert">{error}</p>;
  if (!scene) return null;
  return (
    <GamePanel className="br-map" eyebrow="Okolina bitke" title="Mapa fronta" chamfered={false}>
      <p className="so-note">Ucesnici su oznaceni svijetlim okvirom; crveni krug je radijus bitke.</p>
      <CanvasMapFrame
        scene={scene}
        fitKey={`${record.map.seed}|battle`}
        className="battle-surroundings-frame"
        ariaLabel="Mapa okoline bitke"
        selectedUnitIds={selected}
        focus={focus}
      />
    </GamePanel>
  );
}

export default BattleSurroundingsMap;
