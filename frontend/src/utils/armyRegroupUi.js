import { isBaseBound } from '../../../shared/movement/index.js';
import { resolveSpread } from './armyFormationPositionsUi.js';
import { listUnits } from './armyFormationBoardUi.js';
import { resolveBranchId } from './armyFormationMoveUi.js';

// Prostorna provjera (REQ-SW-1362, REQ-SW-1376): ulaz za prijedlog pregrupisavanja po nivoima. Bataljoni se dijele među brigadama,
// a brigade među divizijama; nivo postoji samo kada ima bar dvije uporedive formacije.
const LEVELS = Object.freeze([
  { key: 'units', label: 'Jedinice', isMember: (group) => group.type === 'unit' },
  { key: 'formations', label: 'Formacije', isMember: (group) => group.type === 'holding' }
]);

const isAir = (unit) => isBaseBound(unit.unitType);

// Vid vojske i rod: kopnene i avijacijske jedinice se ne miješaju, a mješovita formacija prima samo kopnene.
function poolOf(index, group) {
  const units = group.type === 'unit' ? [group] : listUnits(index, group.id);
  return `${resolveBranchId(index, group) ?? 'top'}:${units.length > 0 && units.every(isAir) ? 'air' : 'ground'}`;
}

function resolveLock(index, group) {
  const units = group.type === 'unit' ? [group] : listUnits(index, group.id);
  return units.some((unit) => unit.engagedBattleId != null) || Boolean(group.zonePhase);
}

function buildRegroupInput(index, positions, levelKey = 'units') {
  const level = LEVELS.find((entry) => entry.key === levelKey) ?? LEVELS[0];
  const formations = [];
  const members = [];
  for (const holding of index.groups) {
    if (holding.type !== 'holding' || holding.branchKind || holding.zone !== 'active') continue;
    const children = index.childrenByParent.get(Number(holding.id)) ?? [];
    if (!children.length || !children.every(level.isMember)) continue;
    const placed = children.map((child) => {
      const center = resolveSpread(child.type === 'unit' ? [child] : listUnits(index, child.id), positions).center;
      return center && { id: Number(child.id), formationId: Number(holding.id), pool: poolOf(index, child), locked: resolveLock(index, child), ...center };
    });
    // Formacija sa jedinicom bez poznatog položaja bi dala pogrešan račun, pa se izostavlja.
    if (placed.some((member) => !member)) continue;
    formations.push({ id: Number(holding.id), pool: poolOf(index, holding) });
    members.push(...placed);
  }
  return { formations, members };
}

function listRegroupLevels(index, positions) {
  if (!positions) return [];
  return LEVELS.filter((level) => buildRegroupInput(index, positions, level.key).formations.length > 1);
}

export { buildRegroupInput, listRegroupLevels };
