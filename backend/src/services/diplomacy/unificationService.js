import { UNIFICATION_OFFER_TURNS } from '../../../../shared/diplomacy/index.js';
import { run } from '../../config/database.js';
import { applyDiplomacyEvent, findTurnNumber } from '../../repositories/diplomacy/relationRepository.js';
import { mergeStates } from '../../repositories/unification/stateMergeRepository.js';
import { loadUnificationWorld } from '../../repositories/unification/unificationPartiesRepository.js';
import {
  findUnification,
  insertUnification,
  listPendingUnifications,
  resolveUnification,
  withdrawUnificationsOf
} from '../../repositories/unification/unificationRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import { conflictError, notFoundError, validationError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';

// Ujedinjenje (REQ-SW-643 / REQ-SW-695): predlagac je domacin (ime/drzava ostaju);
// igrac pripajane preuzima AI domacina; ako domacin vec ima igraca, on ostaje.
const atomically = (task) => runExclusive(() => withTransaction(task));

async function createUnificationOffer(simulationIdValue, payload = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const hostId = parsePositiveInteger(payload.fromStateId, 'Drzava domacin');
  const absorbedId = parsePositiveInteger(payload.toStateId, 'Druga drzava');
  return atomically(async () => {
    const world = await loadUnificationWorld(simulationId);
    if (!world.states.has(hostId) || !world.states.has(absorbedId)) {
      throw validationError('Obje drzave moraju biti postojece drzave ove partije.', 'state_not_in_simulation');
    }
    const blocker = world.blockerOf(hostId, absorbedId);
    if (blocker) throw conflictError(blocker, 'unification_not_allowed');
    const sides = [hostId, absorbedId];
    if ((await listPendingUnifications(simulationId)).some((offer) => sides.includes(offer.hostStateId) && sides.includes(offer.absorbedStateId))) {
      throw conflictError('Ponuda ujedinjenja izmedju ovih drzava vec ceka odgovor.', 'unification_pending');
    }
    const createdTurn = await findTurnNumber(simulationId);
    return insertUnification(simulationId, {
      host: world.states.get(hostId), absorbed: world.states.get(absorbedId), createdTurn, deadlineTurn: createdTurn + UNIFICATION_OFFER_TURNS
    });
  });
}

// Unutar transakcije: uslovi se provjeravaju ponovo, jer su se od ponude mogli promijeniti.
async function executeUnification(simulationId, offer) {
  const world = await loadUnificationWorld(simulationId);
  const blocker = world.blockerOf(offer.hostStateId, offer.absorbedStateId);
  if (blocker) throw conflictError(blocker, 'unification_not_allowed');
  const host = world.states.get(offer.hostStateId);
  const absorbed = world.states.get(offer.absorbedStateId);
  const turn = await findTurnNumber(simulationId);
  await mergeStates(simulationId, { host, absorbed, turn });
  await run('UPDATE simulation_unifications SET absorbed_player_id = ? WHERE id = ?;', [absorbed.playerId, offer.id]);
  await resolveUnification(offer.id, 'accepted', turn, `${absorbed.name} je usla u drzavu ${host.name}`);
  await withdrawUnificationsOf(simulationId, absorbed.id, offer.id, turn);
  await applyDiplomacyEvent(simulationId, {
    turn, stateAId: host.id, stateBId: null, kind: 'unification',
    note: `${absorbed.name} se ujedinila sa drzavom ${host.name}`, refKey: `unification:${offer.id}`
  });
  // Svijet se bitno promijenio: svi igraci ponovo potvrdjuju spremnost za potez.
  await run('DELETE FROM simulation_turn_readiness WHERE simulation_id = ? AND turn_number = ?;', [simulationId, turn]);
}

async function answerUnificationOffer(simulationIdValue, idValue, answer) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const id = parsePositiveInteger(idValue, 'ID ponude');
  return atomically(async () => {
    const offer = await findUnification(simulationId, id);
    if (!offer) throw notFoundError('Ponuda ujedinjenja nije pronadjena.', 'unification_not_found');
    if (offer.status !== 'pending') throw conflictError('Na ovu ponudu je vec odgovoreno.', 'unification_resolved');
    if (answer === 'accept') await executeUnification(simulationId, offer);
    else if (answer === 'reject') await resolveUnification(id, 'rejected', await findTurnNumber(simulationId), 'Odbijena');
    else await resolveUnification(id, 'withdrawn', await findTurnNumber(simulationId), 'Povucena');
    return id;
  });
}

export { answerUnificationOffer, createUnificationOffer, executeUnification };
