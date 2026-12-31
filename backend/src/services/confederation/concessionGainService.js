import { resolveConcession, rightsStanceDelta } from '../../../../shared/confederation/concessionGainPolicy.js';
import { findMemberRules, saveConcessionBalance } from '../../repositories/confederation/confederationRulesRepository.js';
import { applyDiplomacyEvent } from '../../repositories/diplomacy/relationRepository.js';
import { applyMemberStanceDelta } from './memberStanceService.js';

// Odnos KF-clanica poslije promjene doprinosa ili prava (REQ-SW-1517). before su pravila clanice prije upisa.
// Poziva se unutar transakcije koja je upisala promjenu.
async function settleConcession(simulationId, memberId, before, { isDemanded = false, after = null } = {}) {
  const outcome = resolveConcession(before, after ?? (await findMemberRules(simulationId, memberId)), { balance: before.concessionBalance, isDemanded });
  if (outcome.gain) await saveConcessionBalance(simulationId, memberId, outcome.balance);
  return outcome;
}

// Ustupak koji republika nije trazila, ili njegovo povlacenje: izmjena na karticama Doprinosi i Pravila republika.
async function applyVoluntaryConcession(simulationId, confederationId, memberId, before) {
  const after = await findMemberRules(simulationId, memberId);
  const { relationDelta } = await settleConcession(simulationId, memberId, before, { after });
  if (relationDelta) {
    await applyDiplomacyEvent(simulationId, {
      kind: relationDelta > 0 ? 'confederation_voluntary_concession' : 'confederation_concession_withdrawn',
      stateAId: confederationId,
      stateBId: memberId,
      relationDelta,
      note: relationDelta > 0 ? 'Konfederacija dala ustupak bez zahtjeva republike' : 'Konfederacija povukla ranije dat ustupak'
    });
  }
  await applyMemberStanceDelta(simulationId, memberId, rightsStanceDelta(before, after));
  return relationDelta;
}

export { applyVoluntaryConcession, settleConcession };
