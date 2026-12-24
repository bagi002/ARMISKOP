import { useMemo } from 'react';
import useSimulationMapRecord from '../../hooks/useSimulationMapRecord';
import { resolveBattleBox } from '../../utils/battleMapFrame.js';
import { buildMapUnitNodes } from '../../utils/mapUnitsUi';
import { buildRecordModel, buildRecordScene } from '../../utils/simulationMapSceneUi.js';
import CanvasMapFrame from './CanvasMapFrame';
import { GamePanel, LoadingState } from '../ui';

// Kadar je blizu, pa jedinice istog polja imaju mjesta jedna pored druge.
const UNIT_SPREAD = 0.7;
// Karta bitke pamti svoj nivo jedinica i kreće od bataljona, da se učesnici ne stope u jednu oznaku.
const UNIT_DEPTH_KEY = 'armiskop.battleMap.unitDepth';

// Mapa okoline bitke susreta (REQ-SW-360, REQ-SW-627): ista scena kao glavna mapa (ikonica bitke u bojama strana),
// centar bitke, radijus i ucesnici istaknuti okvirom; panel kita u ratnoj sobi. Kadar prati radijus bitke, a jedinice
// van bitke su prigušene (REQ-SW-1452).
function BattleSurroundingsMap({ simulationId, battleId, centerCell, radiusKm, engagedGroupIds }) {
  const { status, record, error } = useSimulationMapRecord(simulationId);
  const nodes = useMemo(() => (record?.map ? buildMapUnitNodes(record.map, record.units ?? [], record.states, UNIT_SPREAD) : []), [record]);
  const scene = useMemo(() => (record?.map ? buildRecordScene({ record, model: buildRecordModel(record), units: nodes }) : null), [record, nodes]);
  const { cols, rows } = record?.map ?? {};
  const box = useMemo(() => (cols ? resolveBattleBox({ cols, rows, centerCell, radiusKm }) : null), [cols, rows, centerCell, radiusKm]);
  const selected = useMemo(() => new Set(engagedGroupIds), [engagedGroupIds]);
  const focusBattle = useMemo(() => ({ id: battleId, unitIds: selected }), [battleId, selected]);

  if (status === 'loading') return <LoadingState message="Učitavanje mape okoline…" />;
  if (status === 'error') return <p className="so-note is-error" role="alert">{error}</p>;
  if (!scene) return null;
  return (
    <GamePanel className="br-map" eyebrow="Okolina bitke" title="Mapa fronta" chamfered={false}>
      <p className="so-note">Učesnici su označeni svijetlim okvirom, a jedinice van bitke su prigušene. Crveni krug je radijus bitke.</p>
      <CanvasMapFrame
        scene={scene}
        fitKey={`${record.map.seed}|battle`}
        className="battle-surroundings-frame"
        ariaLabel="Mapa okoline bitke"
        selectedUnitIds={selected}
        focusBattle={focusBattle}
        initialCamera={box ? { box } : null}
        unitDepthKey={UNIT_DEPTH_KEY}
        defaultUnitDepth={0}
      />
    </GamePanel>
  );
}

export default BattleSurroundingsMap;
