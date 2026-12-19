import { formatRoundedNumber } from './displayNumber.js';

// "Ratovi i odnosi" na Pregledu "Moje drzave" (REQ-SW-622): aktivni ratovi mojih drzava (ko vodi, pomak fronta,
// pregovor), najbolji i najgori odnos i broj saveza. Konfederacija gleda i svoje clanice.
const MAX_WARS = 3;

function stateIdsOf(state) {
  return new Set([Number(state.id), ...(state.members ?? []).map((member) => Number(member.id))]);
}

function mySide(war, ids) {
  return (war.participants ?? []).find((participant) => ids.has(Number(participant.stateId)))?.side ?? null;
}

function describeFront(war, side) {
  const net = Number(war.netTerritoryForSideA) || 0;
  const mine = side === 'A' ? net : -net;
  if (!mine) return 'front miruje';
  return `${mine > 0 ? '▲' : '▼'} ${formatRoundedNumber(Math.abs(mine))} km²`;
}

function describeLeader(war, side) {
  if (!war.leadingSide || war.leadingSide === 'tie' || ['Izjednačeno', 'Izjednaceno'].includes(war.leadingSideName)) return { label: 'Izjednačeno', tone: 'neutral' };
  return war.leadingSide === side ? { label: 'Vodiš', tone: 'green' } : { label: 'Gubiš', tone: 'red' };
}

function buildWarRows(wars, state, simulationId) {
  const ids = stateIdsOf(state);
  return (wars ?? []).filter((war) => war.status === 'active').map((war) => {
    const side = mySide(war, ids);
    if (!side) return null;
    return {
      id: war.id,
      name: war.name,
      enemy: side === 'A' ? war.sideBName : war.sideAName,
      front: describeFront(war, side),
      leader: describeLeader(war, side),
      battles: Number(war.activeBattleCount) || 0,
      isNegotiating: Number(war.openNegotiationCount) > 0,
      to: `/simulations/${simulationId}/wars/${war.id}`
    };
  }).filter(Boolean);
}

// relations: [{ stateId, name, color, value }]; treaties: [{ kind, status, stateAId, stateBId }].
function buildStateStanding({ wars = [], relations = [], treaties = [], state, simulationId }) {
  const ids = stateIdsOf(state);
  const others = (relations ?? []).filter((entry) => !ids.has(Number(entry.stateId)) && Number(entry.stateId) !== Number(state.confederation?.id));
  const sorted = [...others].sort((left, right) => Number(right.value) - Number(left.value));
  const warRows = buildWarRows(wars, state, simulationId);
  return {
    wars: warRows.slice(0, MAX_WARS),
    hiddenWarCount: Math.max(0, warRows.length - MAX_WARS),
    best: sorted[0] ?? null,
    worst: sorted.length > 1 ? sorted[sorted.length - 1] : null,
    alliances: (treaties ?? []).filter((treaty) => treaty.kind === 'alliance' && treaty.status === 'active').length,
    activeTreaties: (treaties ?? []).filter((treaty) => treaty.status === 'active').length
  };
}

// Pozicija odnosa -100..100 na traci 0..100 %.
function relationPercent(value) {
  return Math.max(0, Math.min(100, (Number(value) + 100) / 2));
}

export { buildStateStanding, relationPercent };
