import { centerOf, planTerritorialRegroup, rangeKm } from '../../../shared/military/territorialRegroupPlanner.js';
import { isBaseBound } from '../../../shared/movement/index.js';
import { resolveArmyGroupDisplayName } from './armyGroupNameUi.js';
import { distanceKm, resolveSpread } from './armyFormationPositionsUi.js';
import { listUnits } from './armyFormationBoardUi.js';
import { resolveBranchId } from './armyFormationMoveUi.js';

// Prostorna provjera (REQ-SW-1362): prijedlog pregrupisavanja po nivoima. Bataljoni se dijele među brigadama,
// a brigade među divizijama; nivo postoji samo kada ima bar dvije uporedive formacije.
const LEVELS = Object.freeze([
  { key: 'units', label: 'Jedinice u formacijama', isMember: (group) => group.type === 'unit' },
  { key: 'formations', label: 'Formacije u višim formacijama', isMember: (group) => group.type === 'holding' }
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

function buildRegroupInput(index, positions, level) {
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

function buildRegroupPlan(index, positions, levelKey = 'units') {
  const level = LEVELS.find((entry) => entry.key === levelKey) ?? LEVELS[0];
  const input = positions ? buildRegroupInput(index, positions, level) : { formations: [], members: [] };
  return { ...input, moves: planTerritorialRegroup(input.members, input.formations).moves };
}

function listRegroupLevels(index, positions) {
  if (!positions) return [];
  return LEVELS.filter((level) => buildRegroupInput(index, positions, level).formations.length > 1);
}

// Šta igrač dobija od izabranih stavki: udaljenost jedinice prije i poslije, i raspon svake formacije.
function previewRegroup(index, plan, acceptedIds) {
  const nameOf = (id) => resolveArmyGroupDisplayName(index.groupsById.get(id) ?? { id, name: '' });
  const accepted = plan.moves.filter((move) => acceptedIds.has(move.memberId));
  const targetOf = new Map(accepted.map((move) => [move.memberId, move.toId]));
  const membersBefore = (id) => plan.members.filter((member) => member.formationId === id);
  const membersAfter = (id) => plan.members.filter((member) => (targetOf.get(member.id) ?? member.formationId) === id);
  const memberById = new Map(plan.members.map((member) => [member.id, member]));
  const moves = plan.moves.map((move) => {
    const member = memberById.get(move.memberId);
    const arriving = [...membersAfter(move.toId).filter((entry) => entry.id !== member.id), member];
    return {
      ...move, name: nameOf(move.memberId), fromName: nameOf(move.fromId), toName: nameOf(move.toId),
      kmBefore: distanceKm(member, centerOf(membersBefore(move.fromId))), kmAfter: distanceKm(member, centerOf(arriving)),
      from: member, to: centerOf(arriving)
    };
  });
  const touched = new Set(accepted.flatMap((move) => [move.fromId, move.toId]));
  const formations = plan.formations.map(({ id }) => ({
    id, isTouched: touched.has(id), name: nameOf(id), rangeBefore: rangeKm(membersBefore(id)), rangeAfter: rangeKm(membersAfter(id)),
    sizeBefore: membersBefore(id).length, sizeAfter: membersAfter(id).length
  }));
  return { moves, formations, accepted };
}

// Najrasutija formacija, za poruku kada prijedloga nema.
function findWidestFormation(index, plan) {
  return plan.formations.map(({ id }) => ({ id, name: resolveArmyGroupDisplayName(index.groupsById.get(id)), range: rangeKm(plan.members.filter((member) => member.formationId === id)) }))
    .sort((left, right) => right.range - left.range)[0] ?? null;
}

export { buildRegroupPlan, findWidestFormation, listRegroupLevels, previewRegroup };
