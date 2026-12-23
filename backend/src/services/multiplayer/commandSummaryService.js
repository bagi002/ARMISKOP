import { countJointDecisions } from '../../../../shared/government/jointDecisions.js';
import { all } from '../../config/database.js';
import { listRecentProposals } from '../../repositories/simulationMultiplayerProposalRepository.js';
import { resolveTakeoverStatus } from '../confederation/confederationTakeoverService.js';
import { resolveDissolutionChoice } from '../confederation/dissolutionChoiceService.js';
import { getOpenPendingDecisionsForSimulation } from '../government/pendingDecisionService.js';
import { countNegotiationsAwaitingPlayer } from '../peace/peaceNegotiationReadService.js';
import { listParentConfederationSpendNotices } from './parentConfederationSpend.js';
import { listIncomingMail } from './incomingMailService.js';
import { buildTurnTasks } from '../turnTasks/turnTaskService.js';

// Panel "Moja drzava" na Stabu (REQ-SW-584): sta ceka igraca na pocetku poteza.
// Budzet, teritorija i snaga se citaju iz zapisa partije; ovdje su samo otvorene stavke.
// parentConfederations (REQ-SW-656): obavjestenje clanice o potrosnji KF.

async function listOwnedStates(simulationId, playerId) {
  const rows = await all(
    'SELECT id, name FROM simulation_states WHERE simulation_id = ? AND player_id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL ORDER BY id ASC;',
    [simulationId, playerId]
  );
  return rows.map((row) => ({ id: Number(row.id), name: row.name }));
}

function placeholders(ids) {
  return ids.map(() => '?').join(', ');
}

async function listActiveWars(simulationId, stateIds) {
  if (!stateIds.length) return [];
  const rows = await all(
    `SELECT DISTINCT w.id, w.name
       FROM simulation_wars w
       INNER JOIN simulation_war_participants p ON p.war_id = w.id
      WHERE w.simulation_id = ? AND w.status = 'active' AND p.status = 'active' AND p.state_id IN (${placeholders(stateIds)})
      ORDER BY w.id ASC;`,
    [simulationId, ...stateIds]
  );
  return rows.map((row) => ({ id: Number(row.id), name: row.name }));
}

async function countIncomingOffers(simulationId, stateIds) {
  if (!stateIds.length) return 0;
  const [row] = await all(
    `SELECT COUNT(*) AS total FROM simulation_treaty_offers
      WHERE simulation_id = ? AND status = 'pending' AND to_state_id IN (${placeholders(stateIds)});`,
    [simulationId, ...stateIds]
  );
  const [unification] = await all(
    `SELECT COUNT(*) AS total FROM simulation_unifications
      WHERE simulation_id = ? AND status = 'pending' AND absorbed_state_id IN (${placeholders(stateIds)});`,
    [simulationId, ...stateIds]
  );
  return Number(row?.total ?? 0) + Number(unification?.total ?? 0);
}

// Predlog ceka igraca kada je medju potrebnima, a jos nije pristao.
async function listProposalsAwaiting(simulationId, playerId) {
  const proposals = await listRecentProposals(simulationId);
  return proposals.filter((proposal) => proposal.status === 'pending'
    && proposal.requiredPlayerIds.includes(playerId)
    && !proposal.approvedPlayerIds.includes(playerId));
}

async function listOpenProcurementNegotiations(simulationId, stateIds) {
  if (!stateIds.length) return [];
  const rows = await all(
    `SELECT n.id, n.state_id, st.name AS state_name, c.name AS company_name, p.name AS product_name,
            n.quantity, n.origin, n.expires_turn
       FROM simulation_procurement_negotiations n
       INNER JOIN simulation_states st ON st.id = n.state_id
       INNER JOIN simulation_companies c ON c.id = n.company_id
       INNER JOIN simulation_company_products p ON p.id = n.product_id
      WHERE n.simulation_id = ? AND n.status = 'offered' AND COALESCE(n.origin, 'gm') <> 'tender'
        AND n.state_id IN (${placeholders(stateIds)})
      ORDER BY n.expires_turn ASC, n.id ASC;`,
    [simulationId, ...stateIds]
  );
  return rows.map((row) => ({
    id: Number(row.id),
    stateId: Number(row.state_id),
    stateName: row.state_name,
    companyName: row.company_name,
    productName: row.product_name,
    quantity: Number(row.quantity),
    origin: row.origin,
    expiresTurn: Number(row.expires_turn)
  }));
}

function emptyCommandSummary(playerId = null) {
  return {
    playerId,
    stateIds: [],
    wars: [],
    parentConfederations: [],
    incomingMail: [],
    tasks: { turnNumber: null, items: [], failedSources: [] },
    procurementNegotiations: [],
    confederationTakeover: { available: false, used: false, confederationStateId: null, members: [] },
    dissolutionChoice: { available: false, confederationName: null, currentStateIds: [], options: [], expiresTurn: null },
    counts: { incomingOffers: 0, proposalsAwaiting: 0, pendingDecisions: 0, peaceOffers: 0, procurementNegotiations: 0 }
  };
}

async function getCommandSummary(simulationId, playerId) {
  if (!Number.isInteger(Number(playerId)) || Number(playerId) <= 0) {
    return emptyCommandSummary(null);
  }
  const states = await listOwnedStates(simulationId, playerId);
  const stateIds = states.map((state) => state.id);
  const [wars, incomingOffers, proposals, decisions, peaceOffers, confederationTakeover, parentConfederations, incomingMail, dissolutionChoice, procurementNegotiations] = await Promise.all([
    listActiveWars(simulationId, stateIds),
    countIncomingOffers(simulationId, stateIds),
    listProposalsAwaiting(simulationId, Number(playerId)),
    getOpenPendingDecisionsForSimulation(simulationId, { player: { id: playerId } }),
    countNegotiationsAwaitingPlayer(simulationId, playerId),
    resolveTakeoverStatus(simulationId, playerId),
    listParentConfederationSpendNotices(simulationId, stateIds),
    listIncomingMail(simulationId, stateIds),
    resolveDissolutionChoice(simulationId, playerId),
    listOpenProcurementNegotiations(simulationId, stateIds)
  ]);
  return {
    playerId: Number(playerId),
    stateIds,
    tasks: await buildTurnTasks(simulationId, { playerId: Number(playerId), states, decisions: decisions.pending, incomingMail, proposals }),
    wars,
    parentConfederations,
    incomingMail,
    procurementNegotiations,
    confederationTakeover,
    dissolutionChoice,
    counts: {
      incomingOffers,
      proposalsAwaiting: proposals.length,
      pendingDecisions: countJointDecisions(decisions.pending),
      peaceOffers,
      procurementNegotiations: procurementNegotiations.length
    }
  };
}

export { emptyCommandSummary, getCommandSummary, listOpenProcurementNegotiations };
