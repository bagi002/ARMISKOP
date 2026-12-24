import { expandSelection } from './mapUnitsUi.js';
import { cellOf } from './mapOrderUi.js';

// Tekst uz pokazivač dok se bira cilj (REQ-SW-1436): trajanje puta sa servera i odnos snaga iz jedinica na mapi.
// Karta sadrži samo jedinice koje igrač vidi, pa nepoznata snaga ostaje „nije poznato“.
function formatTurns(turns) {
  if (turns === null || turns === undefined) return null;
  if (turns === 0) return 'već na cilju';
  const last = turns % 10;
  const isTeen = turns % 100 >= 11 && turns % 100 <= 14;
  return `${turns} ${!isTeen && last === 1 ? 'potez' : 'poteza'}`;
}

const formatShare = (value) => value.toLocaleString('sr-RS', { maximumFractionDigits: 1 });

function describeForces(own, enemy) {
  if (enemy === null) return 'snaga protivnika nije poznata';
  if (!own || !enemy) return null;
  return own >= enemy ? `naša snaga ${formatShare(own / enemy)} prema 1` : `naša snaga 1 prema ${formatShare(enemy / own)}`;
}

const sumPoints = (nodes) => nodes.reduce((sum, node) => sum + (Number(node.points) || 0), 0);

// Neprijatelj na cilju: pogođena formacija ili sve uočene tuđe jedinice na ćeliji; bez ijedne je null.
function resolveTargetForce(nodes, target, ownStateIds) {
  const isForeign = (node) => node.type === 'unit' && !ownStateIds.has(Number(node.stateId));
  const ids = target.kind === 'unit' ? expandSelection(nodes, target.memberIds?.length ? target.memberIds : [target.unitId]) : null;
  const cell = cellOf(target);
  const found = nodes.filter((node) => isForeign(node) && (ids ? ids.has(node.id) : cell !== undefined && Number(node.cell) === Number(cell)));
  return found.length ? sumPoints(found) : null;
}

function resolveOwnForce(nodes, highlightIds, commandable) {
  const armies = new Set(commandable.map((node) => node.armyId));
  return sumPoints(nodes.filter((node) => node.type === 'unit' && highlightIds.has(node.id) && armies.has(node.armyId)
    && node.zone !== 'formation' && !node.isBaseBound));
}

function describeOrderPreview({ type, preview, error = null, isLoading = false, own = 0, enemy = null }) {
  if (error) return error;
  const travel = isLoading ? 'računam put…' : formatTurns(preview?.turns);
  const forces = type === 'attack' ? describeForces(own, enemy) : null;
  const missing = preview?.noPath ? `bez puta: ${preview.noPath}` : null;
  return [travel, forces, missing].filter(Boolean).join(' · ') || null;
}

export { describeForces, describeOrderPreview, formatTurns, resolveOwnForce, resolveTargetForce };
