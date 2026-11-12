import { all } from '../../config/database.js';
import { RELATION_DELTAS, REPUTATION_DELTAS, resolveGrantRelationDelta } from '../../../../shared/diplomacy/index.js';
import { applyDiplomacyEvent } from './relationRepository.js';

// Ekonomski i UN dogadjaji koji mijenjaju odnose i reputaciju (REQ-SW-362, REQ-SW-363).
async function recordGrantRelation(simulationId, fromStateId, toStateId, amount, recipientBudget) {
  await applyDiplomacyEvent(simulationId, {
    stateAId: fromStateId, stateBId: toStateId, kind: 'grant',
    relationDelta: resolveGrantRelationDelta(amount, recipientBudget), note: `Grant ${Math.round(Number(amount)).toLocaleString('sr-RS')} EUR`
  });
}

async function recordCreditRepaid(simulationId, transferRow) {
  await applyDiplomacyEvent(simulationId, {
    stateAId: Number(transferRow.to_state_id), stateBId: Number(transferRow.from_state_id), kind: 'credit_repaid',
    relationDelta: RELATION_DELTAS.creditRepaid, note: 'Kredit otplacen', refKey: `credit_repaid:${transferRow.id}`
  });
}

// Duznik bez budzeta za ratu: jednom po kreditu (rata se i dalje naplacuje).
async function recordCreditDefault(simulationId, transferRow) {
  await applyDiplomacyEvent(simulationId, {
    stateAId: Number(transferRow.to_state_id), stateBId: Number(transferRow.from_state_id), kind: 'credit_default',
    relationDelta: RELATION_DELTAS.creditDefault, note: 'Rata kredita nije pokrivena budzetom', refKey: `credit_default:${transferRow.id}`
  });
}

async function loadResolutionSanctionTarget(simulationId, resolutionId) {
  const [row] = await all(
    `SELECT target_scope, target_state_id, resolution_type, base_market_purchase_ban, base_blocked_categories, base_un_tax_percent,
       conditional_market_purchase_ban, conditional_blocked_categories, conditional_un_tax_percent
     FROM simulation_un_resolutions WHERE simulation_id = ? AND id = ?;`,
    [simulationId, resolutionId]
  );
  if (!row || row.target_scope !== 'state' || row.target_state_id === null || row.resolution_type === 'repeal') return null;
  const hasMeasure = Number(row.base_market_purchase_ban) === 1 || Number(row.conditional_market_purchase_ban) === 1
    || (row.base_blocked_categories ?? '[]') !== '[]' || (row.conditional_blocked_categories ?? '[]') !== '[]'
    || Number(row.base_un_tax_percent ?? 0) > 0 || Number(row.conditional_un_tax_percent ?? 0) > 0;
  return hasMeasure ? Number(row.target_state_id) : null;
}

// Isti glas (za ili protiv) +2 za svaki par; usvojena sankcija protiv drzave -15 sa svakim ko je glasao za.
async function recordUnResolutionRelations(simulationId, resolutionId, status) {
  const votes = await all(
    "SELECT voter_state_id, vote FROM simulation_un_resolution_votes WHERE simulation_id = ? AND resolution_id = ? AND vote IN ('yes', 'no');",
    [simulationId, resolutionId]
  );
  for (const group of ['yes', 'no']) {
    const voters = votes.filter((vote) => vote.vote === group).map((vote) => Number(vote.voter_state_id)).sort((a, b) => a - b);
    for (let left = 0; left < voters.length; left += 1) {
      for (let right = left + 1; right < voters.length; right += 1) {
        await applyDiplomacyEvent(simulationId, {
          stateAId: voters[left], stateBId: voters[right], kind: 'un_same_vote', relationDelta: RELATION_DELTAS.unSameVote,
          note: 'Isti glas u UN', refKey: `un_vote:${resolutionId}:${voters[left]}:${voters[right]}`
        });
      }
    }
  }
  if (status !== 'adopted') return;
  const targetStateId = await loadResolutionSanctionTarget(simulationId, resolutionId);
  if (targetStateId === null) return;
  for (const vote of votes.filter((row) => row.vote === 'yes' && Number(row.voter_state_id) !== targetStateId)) {
    await applyDiplomacyEvent(simulationId, {
      stateAId: Number(vote.voter_state_id), stateBId: targetStateId, kind: 'un_sanction', relationDelta: RELATION_DELTAS.unSanction,
      note: 'Glas za UN sankcije', refKey: `un_sanction:${resolutionId}:${vote.voter_state_id}`
    });
  }
}

async function recordContractFulfilled(contractId) {
  const [row] = await all('SELECT simulation_id, state_id FROM simulation_procurement_contracts WHERE id = ?;', [contractId]);
  if (!row) return;
  await applyDiplomacyEvent(Number(row.simulation_id), {
    stateAId: Number(row.state_id), stateBId: null, kind: 'contract_fulfilled',
    reputationDelta: REPUTATION_DELTAS.contractFulfilled, note: 'Ispunjen ugovor sa kompanijom', refKey: `contract:${contractId}`
  });
}

export { recordContractFulfilled, recordCreditDefault, recordCreditRepaid, recordGrantRelation, recordUnResolutionRelations };
