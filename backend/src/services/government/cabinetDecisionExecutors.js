import {
  findConfederationMembership, findStateFlags, insertConfederationMember
} from '../../repositories/cabinet/cabinetLookupRepository.js';
import { areStatesAtWar } from '../../repositories/diplomacy/diplomacyAccessRepository.js';
import { applyStateBudgetTransfer } from '../../repositories/simulationStateBudgetTransferRepository.js';
import { syncStatePots } from '../../repositories/simulationStateBudgetPotRepository.js';
import { WarError, conflictError } from '../warErrors.js';

// Izvrsioci odluka ministara finansija i spoljnih poslova (REQ-SW-427, REQ-SW-428, REQ-SW-441);
// rade unutar transakcije odgovora na odluku, pa obicne greske postaju WarError (status failed).
async function asConflict(work, code) {
  try {
    return await work();
  } catch (error) {
    if (error instanceof WarError) throw error;
    throw conflictError(error.message, code);
  }
}

async function executeCredit(simulationId, decision) {
  const { lenderId, borrowerId, amount, interestPercent, installmentCount, lenderName, borrowerName } = decision.payload;
  await asConflict(async () => {
    await syncStatePots(Number(lenderId));
    await applyStateBudgetTransfer(simulationId, {
      mode: 'credit', fromStateId: Number(lenderId), toStateId: Number(borrowerId),
      amount: Number(amount), interestPercent: Number(interestPercent), installmentCount: Number(installmentCount)
    });
  }, 'credit_failed');
  return `Kredit ${lenderName} -> ${borrowerName} isplacen.`;
}

// decision.stateId je konfederacija koja prima clanicu.
async function executeConfederationJoin(simulationId, decision) {
  const { memberId, memberName, contributionPercent } = decision.payload;
  const confederation = await findStateFlags(simulationId, decision.stateId);
  const member = await findStateFlags(simulationId, Number(memberId));
  if (!confederation?.isConfederation) throw conflictError('Drzava vise nije konfederacija.', 'confederation_missing');
  if (!member || member.isConfederation) throw conflictError('Kandidat ne moze biti clanica.', 'confederation_member_invalid');
  if (await findConfederationMembership(simulationId, member.id)) throw conflictError('Kandidat je vec clanica konfederacije.', 'confederation_member_exists');
  if (await areStatesAtWar(simulationId, confederation.id, member.id)) throw conflictError('Kandidat je u ratu sa konfederacijom.', 'confederation_at_war');
  await insertConfederationMember(simulationId, confederation.id, member.id, Number(contributionPercent));
  return `${memberName} je primljen u konfederaciju ${confederation.name} (doprinos ${contributionPercent}%).`;
}

const CABINET_DECISION_EXECUTORS = Object.freeze({
  credit_request: executeCredit,
  credit_offer: executeCredit,
  confederation_join: executeConfederationJoin
});

export { CABINET_DECISION_EXECUTORS };
