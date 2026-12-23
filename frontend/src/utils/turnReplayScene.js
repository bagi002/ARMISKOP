import { buildMapDecor, createHexGrid } from './mapEngine.js';
import { buildOwnerGeometry } from './mapRenderGeometry.js';
import { buildMapUnitNodes } from './mapUnitsUi.js';
import { buildRecordModel, buildRecordScene } from './simulationMapSceneUi.js';
import { resolveReplayCamera } from './turnReplayUi.js';

// Scene prije i poslije poteza za prelaz na mapi (REQ-SW-1378). Rijeke, sume i putevi su isti, pa se racunaju jednom.
function buildReplayScenes({ previous, next, changes }) {
  const decor = buildMapDecor(next.map, next.cities ?? [], next.map.decor ?? null);
  const toScene = (record) => buildRecordScene({
    record, decor, model: buildRecordModel(record), units: buildMapUnitNodes(record.map, record.units ?? [], record.states)
  });
  const { map } = next;
  const gained = buildOwnerGeometry(createHexGrid(map.cols, map.rows), map.landCells, changes.holders.map((change) => (change ? String(change.to) : null)));
  const scene = toScene(next);
  return {
    scene,
    fromScene: toScene(previous),
    areas: Object.values(gained.paths).map((d) => new Path2D(d)),
    camera: resolveReplayCamera(changes.box, scene.worldBox)
  };
}

export { buildReplayScenes };
