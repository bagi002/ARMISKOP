import { EXPIRING_TURNS, assessThreat, compareThreats, suggestStep } from '../../../../shared/diplomacy/index.js';
import { loadConfederationOfMembers } from '../../repositories/confederationMembershipRepository.js';
import { findTurnNumber, listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { listActiveTreaties } from '../../repositories/diplomacy/treatyRepository.js';
import { listActiveWarSides } from '../../repositories/premier/premierWarRepository.js';
import { loadNeighbors } from '../premier/premierWorldService.js';
import { notFoundError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { loadStateProfiles } from './stateProfileService.js';

// Prijetnje i saveznici u miru (REQ-SW-1441, Issue #893). Konfederacija je jedna sila: njena vojska i vojske članica
// se sabiraju, a susjed je ona, ne članica koja drži granicu. Snaga je javni podatak iz profila države.
const sumPoints = (profiles) => profiles.reduce((sum, { points }) => (sum === null || points === null ? null : sum + points), 0);

function groupByPower(profiles, powerOf) {
  const powers = new Map();
  profiles.forEach((profile) => powers.set(powerOf(profile.stateId), [...(powers.get(powerOf(profile.stateId)) ?? []), profile]));
  return powers;
}

function listRelationsOf(rows, stateId) {
  return new Map(rows.filter((row) => [row.stateAId, row.stateBId].includes(stateId))
    .map((row) => [row.stateAId === stateId ? row.stateBId : row.stateAId, Number(row.value) || 0]));
}

// Sporazumi države i konfederacije kojoj pripada. Savez ima rok tek kad je raskid najavljen.
function listOwnTreaties(treaties, ownIds, profiles, turnNumber) {
  return treaties.filter((treaty) => ownIds.includes(treaty.stateAId) !== ownIds.includes(treaty.stateBId)).map((treaty) => {
    const partner = profiles.get(ownIds.includes(treaty.stateAId) ? treaty.stateBId : treaty.stateAId);
    return partner ? {
      id: treaty.id, kind: treaty.kind, stateId: partner.stateId, name: partner.name, color: partner.color,
      isEnding: treaty.noticeTurn !== null,
      endTurn: treaty.endTurn, turnsLeft: treaty.endTurn === null ? null : Math.max(0, treaty.endTurn - turnNumber)
    } : null;
  }).filter(Boolean);
}

async function getStateThreatsRecord(simulationIdValue, stateIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID države');
  const profiles = await loadStateProfiles(simulationId);
  const own = profiles.get(stateId);
  if (!own) throw notFoundError('Država nije pronađena u ovoj partiji.', 'state_not_found');
  const [confederationOf, relationRows, neighborsOf, turnNumber, wars, treaties] = await Promise.all([
    loadConfederationOfMembers(simulationId), listRelationRows(simulationId), loadNeighbors(simulationId), findTurnNumber(simulationId),
    listActiveWarSides(simulationId), listActiveTreaties(simulationId)
  ]);
  const powerOf = (id) => confederationOf.get(Number(id)) ?? Number(id);
  const powers = groupByPower(profiles, powerOf);
  const pointsOf = (id) => sumPoints(powers.get(powerOf(id)) ?? []);
  const ownPower = powerOf(stateId);
  const ownIds = [...new Set([stateId, ownPower])];
  const relations = listRelationsOf(relationRows, stateId);
  const agreements = listOwnTreaties(treaties, ownIds, profiles, turnNumber);
  // Republika gleda svoju granicu, a konfederacija granice svih članica.
  const borderIds = own.isConfederation ? powers.get(ownPower).map((profile) => profile.stateId) : [stateId];
  const neighbors = new Set(borderIds.flatMap((id) => [...(neighborsOf.get(id) ?? [])]).map(powerOf));
  const enemies = new Set(wars.flatMap(({ sides }) => ['A', 'B'].filter((side) => sides[side].some((id) => ownIds.includes(id)))
    .flatMap((side) => sides[side === 'A' ? 'B' : 'A'])).map(powerOf));

  const threats = [...new Set([...neighbors, ...enemies])].filter((id) => id !== ownPower && profiles.has(id)).map((id) => {
    const { name, color, isConfederation } = profiles.get(id);
    const shared = agreements.filter((entry) => powerOf(entry.stateId) === id);
    const relation = relations.get(id) ?? 0;
    return {
      stateId: id, name, color, isConfederation, relation, points: pointsOf(id), isNeighbor: neighbors.has(id), agreements: shared,
      ...assessThreat({ relation, points: pointsOf(id), ownPoints: pointsOf(stateId), treatyKinds: shared.map((entry) => entry.kind), isAtWar: enemies.has(id) })
    };
  }).sort(compareThreats);
  return {
    turnNumber, stateId, ownPoints: pointsOf(stateId), threats, step: suggestStep(threats[0]),
    allies: agreements.filter((entry) => entry.kind === 'alliance').map((entry) => ({ ...entry, points: pointsOf(entry.stateId), relation: relations.get(entry.stateId) ?? 0 })),
    expiring: agreements.filter((entry) => entry.turnsLeft !== null && entry.turnsLeft <= EXPIRING_TURNS).sort((a, b) => a.turnsLeft - b.turnsLeft)
  };
}

export { getStateThreatsRecord };
