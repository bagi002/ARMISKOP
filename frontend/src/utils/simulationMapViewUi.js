import { createDomainContext, createHexGrid } from './mapEngine.js';
import { buildOwnerGeometry, buildSilhouettePath, resolveCellsViewBox } from './mapRenderGeometry.js';

// Napredak aktivne bitke (samo prikaz): front > 0 - prve celije podrucja napada
// koje odbrana jos drzi; front < 0 - prve celije zaledja napadaca.
function applyBattleProgress(map, battles) {
  const holders = [...map.holders];
  const localByCell = new Map(map.landCells.map((cell, local) => [cell, local]));
  battles.forEach((battle) => {
    const count = Math.round(Math.abs(battle.frontPosition) / map.cellKm2);
    if (count === 0) return;
    const advancing = battle.frontPosition > 0;
    const cells = advancing ? battle.targetCells : battle.backlineCells;
    const loser = advancing ? battle.defenderStateId : battle.attackerStateId;
    const gainer = advancing ? battle.attackerStateId : battle.defenderStateId;
    let moved = 0;
    for (const cell of cells) {
      if (moved >= count) break;
      const local = localByCell.get(cell);
      if (local === undefined || holders[local] !== loser) continue;
      holders[local] = gainer;
      moved += 1;
    }
  });
  return holders;
}

function resolveDisplayOwner(stateById, mode, stateId) {
  if (mode !== 'confederations') return String(stateId);
  const state = stateById.get(stateId);
  return String(state?.confederationId ?? stateId);
}

function buildSimulationMapModel({ map, states, battles, mode }) {
  const grid = createHexGrid(map.cols, map.rows);
  const domain = createDomainContext(grid, map.landCells);
  const stateById = new Map(states.map((state) => [state.id, state]));
  const holders = applyBattleProgress(map, battles);
  const owners = holders.map((holder) => resolveDisplayOwner(stateById, mode, holder));
  const officials = map.officials.map((official) => resolveDisplayOwner(stateById, mode, official));
  const hatchKeys = owners.map((owner, local) => (owner === officials[local] ? null : `${owner}>${officials[local]}`));
  const political = buildOwnerGeometry(grid, map.landCells, owners);
  const hatch = buildOwnerGeometry(grid, map.landCells, hatchKeys, { smoothing: 1 });
  const hatchPairs = Object.keys(hatch.paths).map((key, index) => {
    const [holder, official] = key.split('>');
    return { id: `map-hatch-${index}`, key, holder, official };
  });

  return {
    viewBox: resolveCellsViewBox(domain),
    silhouette: buildSilhouettePath(grid, map.landCells),
    paths: political.paths,
    labels: political.labels,
    hatchPairs,
    hatchPaths: hatchPairs.map((pair) => ({ id: pair.id, d: hatch.paths[pair.key], patternId: pair.id })),
    cellCountByOwner: owners.reduce((counts, owner) => counts.set(owner, (counts.get(owner) ?? 0) + 1), new Map())
  };
}

function buildLegendEntries(states, mode) {
  if (mode !== 'confederations') {
    return states.filter((state) => !state.isConfederation && state.territoryKm2 > 0)
      .map((state) => ({ key: String(state.id), name: state.name, color: state.color, km2: state.territoryKm2, group: state.confederationName }));
  }
  const members = states.filter((state) => state.confederationId !== null);
  return states.filter((state) => state.confederationId === null).map((state) => {
    const km2 = state.isConfederation
      ? members.filter((member) => member.confederationId === state.id).reduce((sum, member) => sum + member.territoryKm2, 0)
      : state.territoryKm2;
    return { key: String(state.id), name: state.name, color: state.color, km2, group: null };
  }).filter((entry) => entry.km2 > 0);
}

export { applyBattleProgress, buildLegendEntries, buildSimulationMapModel };
