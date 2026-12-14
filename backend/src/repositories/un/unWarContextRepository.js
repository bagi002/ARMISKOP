import { all } from '../../config/database.js';
import { buildUnComplianceBoard } from '../simulationUnComplianceRepository.js';
import { listActiveUnMembershipRows } from '../simulationUnSharedRepository.js';

// Kontekst aktivnih ratova za pravila UN mandata (REQ-SW-782): strana maticne drzave u ratu za nezavisnost i
// teske povrede po strani iz postojecih evidencija (prekrseni sporazumi, tabla nadzora UN).
async function listActiveWarParticipants(simulationId) {
  return all(
    `SELECT w.id AS war_id, w.start_turn_number, p.state_id, p.side, p.status, p.state_name_snapshot AS state_name
     FROM simulation_wars w INNER JOIN simulation_war_participants p ON p.war_id = w.id
     WHERE w.simulation_id = ? AND w.status = 'active' AND p.state_id IS NOT NULL ORDER BY p.id ASC;`,
    [simulationId]
  );
}

// Strana suprotna republici koja je proglasila nezavisnost.
function resolveParentSide(participants, crisis) {
  if (!crisis) return null;
  const sideOf = (stateId) => participants.find((row) => Number(row.state_id) === Number(stateId))?.side ?? null;
  const republicSide = sideOf(crisis.republic_state_id);
  if (republicSide) return republicSide === 'A' ? 'B' : 'A';
  return sideOf(crisis.confederation_state_id);
}

// Pakt ili savez prekrsen ovim ratom: prekrsilac i napadnuta drzava su na suprotnim stranama, od pocetka rata.
function treatyViolations(participants, breaches, side) {
  const startTurn = Number(participants[0].start_turn_number);
  const onSide = (stateId, wanted) => participants.find((row) => Number(row.state_id) === Number(stateId) && row.side === wanted);
  return breaches.filter((breach) => Number(breach.turn_number) >= startTurn).flatMap((breach) => {
    const violator = onSide(breach.state_a_id, side);
    const victim = onSide(breach.state_b_id, side === 'A' ? 'B' : 'A');
    if (violator?.status !== 'active' || !victim) return [];
    return [{ stateId: Number(violator.state_id), text: `${violator.state_name}: ${breach.note} (${victim.state_name})` }];
  });
}

function limitViolations(participants, board, side) {
  return participants.filter((row) => row.side === side && row.status === 'active').flatMap((row) => {
    const entry = board.find((item) => item.stateId === Number(row.state_id));
    return entry?.violations.length
      ? [{ stateId: entry.stateId, text: `${row.state_name}: krsi limite vazece UN rezolucije (${entry.violations.length})` }]
      : [];
  });
}

// Vraca Map(warId -> { parentSide, violations: { A, B } }). complianceBoard se prosljedjuje kada je vec izracunat.
async function loadUnWarContexts(simulationId, complianceBoard = null) {
  const rows = await listActiveWarParticipants(simulationId);
  if (!rows.length) return new Map();
  const crises = await all(
    `SELECT war_id, republic_state_id, confederation_state_id FROM simulation_independence_crises
     WHERE simulation_id = ? AND war_id IS NOT NULL;`,
    [simulationId]
  );
  const uprisingWars = new Set((await all(
    'SELECT war_id FROM simulation_uprisings WHERE simulation_id = ? AND war_id IS NOT NULL;', [simulationId]
  )).map(({ war_id }) => Number(war_id)));
  const breaches = await all(
    "SELECT turn_number, state_a_id, state_b_id, note FROM simulation_relation_events WHERE simulation_id = ? AND kind = 'treaty_broken';",
    [simulationId]
  );
  const board = complianceBoard
    ?? (await buildUnComplianceBoard(simulationId, await listActiveUnMembershipRows(simulationId)));
  const contexts = new Map();
  for (const warId of new Set(rows.map((row) => Number(row.war_id)))) {
    const participants = rows.filter((row) => Number(row.war_id) === warId);
    const violationsOf = (side) => [...treatyViolations(participants, breaches, side), ...limitViolations(participants, board, side)];
    contexts.set(warId, {
      isUprising: uprisingWars.has(warId),
      parentSide: resolveParentSide(participants, crises.find((crisis) => Number(crisis.war_id) === warId)),
      violations: { A: violationsOf('A'), B: violationsOf('B') }
    });
  }
  return contexts;
}

export { loadUnWarContexts };
