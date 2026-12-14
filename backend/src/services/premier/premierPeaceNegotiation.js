import { OFFER_COOLDOWN_TURNS } from '../../../../shared/government/index.js';
import { all } from '../../config/database.js';
import { listActiveWarSides } from '../../repositories/premier/premierWarRepository.js';
import { findStatePlayer } from '../../repositories/simulationOwnershipRepository.js';
import { buildPeacePayload } from '../government/pendingDecisionExecutors.js';
import { listExitingMembers } from '../confederation/secessionPeaceService.js';
import { openAiNegotiation } from '../peace/peaceNegotiationService.js';

// Ponuda mira AI premijera drzavi igraca (REQ-SW-609): isti uslovi kao odluka na cekanju, ali kao pregovor
// u kojem igrac moze prihvatiti, odbiti ili poslati kontra-ponudu. Drzava bez igraca dobija odluku kao do sada.

// Pregovor ovog rata otvoren ili zatvoren u posljednjih OFFER_COOLDOWN_TURNS poteza -> nova ponuda se ne salje.
async function hasRecentNegotiation(simulationId, warId, turnNumber) {
  const [row] = await all(
    `SELECT id FROM simulation_peace_negotiations
      WHERE simulation_id = ? AND war_id = ? AND (status = 'open' OR COALESCE(closed_turn, opened_turn) >= ?) LIMIT 1;`,
    [simulationId, warId, turnNumber - OFFER_COOLDOWN_TURNS]
  );
  return Boolean(row);
}

// Vraca null (drzava nije igraceva), 'cooldown' ili otvoren pregovor.
async function offerToPlayer(simulationId, world, action, turnNumber) {
  if ((await findStatePlayer(simulationId, action.targetId)) === null) return null;
  if (await hasRecentNegotiation(simulationId, action.warId, turnNumber)) return 'cooldown';
  const war = (await listActiveWarSides(simulationId)).find((entry) => entry.warId === Number(action.warId));
  const from = war?.participants.find((entry) => entry.stateId === Number(world.stateId));
  const to = war?.participants.find((entry) => entry.stateId === Number(action.targetId));
  if (!from || !to || from.side === to.side) return 'cooldown';
  const body = buildPeacePayload(action.terms, from, to, `${world.stateName} - ${action.targetName}`, await listExitingMembers(simulationId, war, from));
  return (await openAiNegotiation(simulationId, action.warId, world.stateId, body)) ?? null;
}

export { offerToPlayer };
