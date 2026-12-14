import { applyStateNameScheduleTurn } from '../../services/stateNames/stateNameScheduleService.js';
import { all, run } from '../../config/database.js';
import { INDEPENDENCE_STATUS, REINTEGRATION_PEACE_TURNS, SECESSION_BORDER_CLAUSES, SECESSION_OUTCOMES } from '../../../../shared/confederation/index.js';
import { applyStateColorScheduleTurn } from '../../services/stateNames/stateColorScheduleService.js';
import { conflictError, validationError } from '../../services/warErrors.js';
import { findConfederationMembership, insertConfederationMember } from '../cabinet/cabinetLookupRepository.js';
import { listWarParticipantRows } from '../simulationWarSharedRepository.js';
import { clearCollapseSchedule } from './confederationCollapseScheduleRepository.js';
import { findCrisisByWarId } from './independenceCrisisRepository.js';
import { applyReintegrationTerms } from './reintegrationTermsRepository.js';

const MEMBERSHIP_COLUMNS = [
  'contribution_percent', 'un_allowed', 'army_allowed', 'army_limit', 'weapon_limits',
  'power_focus', 'independence_stance', 'power_bias', 'independence_desire', 'stance_schedule', 'stance_locked'
];

async function snapshotSecessionMembership(simulationId, republicId) {
  const [row] = await all(
    'SELECT * FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id = ?;',
    [simulationId, republicId]
  );
  return row ? JSON.stringify(Object.fromEntries(MEMBERSHIP_COLUMNS.map((key) => [key, row[key]]))) : null;
}

function validateSecessionSettlement(crisis, payload, participants) {
  if (!crisis) {
    if (payload.secessionOutcome) throw validationError('Ishod nezavisnosti vazi samo za rat za nezavisnost.', 'unexpected_secession_outcome');
    return;
  }
  const principals = [crisis.confederationStateId, crisis.republicStateId];
  const signatories = participants.filter((row) => row.status === 'active'
    && payload.signatoryParticipantIds.includes(Number(row.id)));
  if (signatories.length !== principals.length || !principals.every((id) => signatories.some((row) => Number(row.state_id) === id))) {
    throw validationError('Mir i primirje potpisuju i konfederacija i republika koja se otcijepila.', 'secession_signatories');
  }
  if (payload.scope === 'ceasefire') {
    if (payload.secessionOutcome || payload.clauses.length) {
      throw validationError('Primirje u ratu za nezavisnost uredjuje samo trajanje prekida vatre.', 'secession_ceasefire_terms');
    }
    return;
  }
  if (payload.scope !== 'comprehensive' || !Object.hasOwn(SECESSION_OUTCOMES, payload.secessionOutcome)) {
    throw validationError('Izaberi sveobuhvatni mir i ishod nezavisnosti republike.', 'secession_outcome_required');
  }
  if (payload.territorialPrinciple !== 'status_quo_ante' || payload.occupationDecisions.length
    || payload.clauses.some((clause) => SECESSION_BORDER_CLAUSES.has(clause.type))) {
    throw validationError('Trajni mir vraca okupirane zone zvanicnim vlasnicima i primjenjuje izabrani status republike.', 'secession_borders');
  }
}

async function loadSecessionSettlement(simulationId, warId, payload, participants) {
  const crisis = await findCrisisByWarId(simulationId, warId);
  if (!crisis && !payload.secessionOutcome) return null;
  validateSecessionSettlement(crisis, payload, participants ?? await listWarParticipantRows(warId));
  if (!crisis || payload.scope === 'ceasefire') return crisis;
  const membership = await findConfederationMembership(simulationId, crisis.republicStateId);
  if (membership && (payload.secessionOutcome === 'reintegration') !== (membership.confederationId === crisis.confederationStateId)) {
    throw conflictError('Trenutno clanstvo republike nije spojivo sa izabranim ishodom.', 'secession_membership_conflict');
  }
  return crisis;
}

async function hasRecentReintegration(simulationId, confederationId, republicId, turnNumber) {
  const [row] = await all(
    `SELECT 1 FROM simulation_independence_crises c
     JOIN simulation_wars w ON w.id = c.war_id AND w.simulation_id = c.simulation_id
     WHERE c.simulation_id = ? AND c.confederation_state_id = ? AND c.republic_state_id = ?
       AND c.war_outcome = 'reintegration' AND w.end_turn_number > ? LIMIT 1;`,
    [simulationId, confederationId, republicId, turnNumber - REINTEGRATION_PEACE_TURNS]
  );
  return Boolean(row);
}

async function restoreMembership(crisis) {
  const { simulationId, confederationStateId, republicStateId } = crisis;
  if (!await findConfederationMembership(simulationId, republicStateId)) {
    const [row] = await all('SELECT former_membership FROM simulation_independence_crises WHERE id = ?;', [crisis.id]);
    const snapshot = JSON.parse(row.former_membership ?? '{}');
    const [fallback] = await all(
      'SELECT COALESCE(AVG(contribution_percent), 0) AS contribution FROM simulation_confederation_members WHERE confederation_state_id = ?;',
      [confederationStateId]
    );
    await insertConfederationMember(simulationId, confederationStateId, republicStateId, snapshot.contribution_percent ?? fallback.contribution);
    const keys = MEMBERSHIP_COLUMNS.filter((key) => key !== 'contribution_percent' && Object.hasOwn(snapshot, key));
    if (keys.length) {
      await run(
        `UPDATE simulation_confederation_members SET ${keys.map((key) => `${key} = ?`).join(', ')}
         WHERE simulation_id = ? AND member_state_id = ?;`,
        [...keys.map((key) => snapshot[key]), simulationId, republicStateId]
      );
    }
  }
  await applyStateColorScheduleTurn(simulationId, republicStateId);
  await applyStateNameScheduleTurn(simulationId, republicStateId);
  await clearCollapseSchedule(simulationId, confederationStateId);
}

async function resolveSecessionSettlement(crisis, outcome) {
  if (outcome === 'reintegration') {
    await restoreMembership(crisis);
    await applyReintegrationTerms(crisis);
  }
  await run('UPDATE simulation_independence_crises SET status = ?, war_outcome = ? WHERE id = ?;', [
    INDEPENDENCE_STATUS.RESOLVED, outcome, crisis.id
  ]);
}

export { hasRecentReintegration, loadSecessionSettlement, resolveSecessionSettlement, restoreMembership, snapshotSecessionMembership };
