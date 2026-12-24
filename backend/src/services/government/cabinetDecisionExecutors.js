import { applyUprisingAdmissionTerms } from '../../repositories/confederation/uprisingAdmissionTermsRepository.js';
import { applyStateNameScheduleTurn } from '../stateNames/stateNameScheduleService.js';
import { describeJoinVotes, describeRightsDemand, effectiveWeaponLimits, normalizeMemberRules } from '../../../../shared/confederation/index.js';
import { MINISTER_RETIRED_KIND } from '../../../../shared/government/ministerRetirementPolicy.js';
import {
  findConfederationMembership, findStateFlags, insertConfederationMember, updateConfederationContribution
} from '../../repositories/cabinet/cabinetLookupRepository.js';
import { findMemberRules, saveMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { areStatesAtWar } from '../../repositories/diplomacy/diplomacyAccessRepository.js';
import { applyStateBudgetTransfer } from '../../repositories/simulationStateBudgetTransferRepository.js';
import { syncStatePots } from '../../repositories/simulationStateBudgetPotRepository.js';
import { WarError, conflictError } from '../warErrors.js';
import { executeConfederationRightsPropose } from './rightsProposeExecutor.js';
import { loadJoinTally } from '../confederation/joinVoteService.js';
import { uprisingAccessionBlock } from '../../repositories/confederation/uprisingConfederationRepository.js';
import { isAtWar, sharesConfederationNation } from '../foreign/foreignConfederationKinship.js';
import { executeAdmissionOffer } from '../confederation/uprisingAdmissionExecutor.js';
import { executeSecessionPactOffer } from '../confederation/secessionPactOffer.js';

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
  return `Kredit ${lenderName} -> ${borrowerName} isplaćen.`;
}

// decision.stateId je konfederacija koja prima clanicu.
async function executeConfederationJoin(simulationId, decision) {
  const { memberId, memberName, contributionPercent } = decision.payload;
  const confederation = await findStateFlags(simulationId, decision.stateId);
  const member = await findStateFlags(simulationId, Number(memberId));
  if (!confederation?.isConfederation) throw conflictError('Država više nije konfederacija.', 'confederation_missing');
  if (!member || member.isConfederation) throw conflictError('Kandidat ne može biti članica.', 'confederation_member_invalid');
  if (await findConfederationMembership(simulationId, member.id)) throw conflictError('Kandidat je već članica konfederacije.', 'confederation_member_exists');
  if (await areStatesAtWar(simulationId, confederation.id, member.id)) throw conflictError('Kandidat je u ratu sa konfederacijom.', 'confederation_at_war');
  // Zastita na izvrsenju (REQ-SW-720, REQ-SW-733): isto pravilo vazi za AI, stari zahtjev i potvrdu GM-a.
  const uprisingBlock = await uprisingAccessionBlock(simulationId, confederation.id, member.id);
  if (uprisingBlock) throw conflictError(uprisingBlock, 'confederation_uprising_admission');
  const tally = await loadJoinTally(simulationId, confederation.id, member.id, decision);
  if (!tally.uprising && !(await sharesConfederationNation(simulationId, member.id, confederation.id))
    && !(await isAtWar(simulationId, member.id)) && !tally.allFriendly) {
    throw conflictError(
      `${memberName} je druge nacije od konfederacije ${confederation.name}: suverena država ne ulazi u nju u miru ako sve članice nisu u dobrim odnosima sa njom.`,
      'confederation_foreign_nation'
    );
  }
  if (!tally.passed) throw conflictError(`Prijem odbijen: ${describeJoinVotes(tally)}.`, 'confederation_vote_failed');
  await insertConfederationMember(simulationId, confederation.id, member.id, Number(contributionPercent));
  // Ustanicka drzava ulazi po posebnim uslovima konfederacije, ne po svojoj ponudi (REQ-SW-837).
  const terms = tally.uprising ? await applyUprisingAdmissionTerms(simulationId, confederation.id, member.id, contributionPercent) : null;
  await applyStateNameScheduleTurn(simulationId, member.id);
  const contribution = terms?.contribution ?? contributionPercent;
  const special = terms ? `; posebni uslovi: bez UN, vojska do ${terms.rules.armyLimit} vojnika, teško naoružanje zamrznuto, federalni univerziteti` : '';
  return `${memberName} je primljen u konfederaciju ${confederation.name} (doprinos ${contribution}%${special}; ${describeJoinVotes(tally)}).`;
}

// Zahtjev AI republike: doprinos i/ili prava (REQ-SW-614). decision.stateId = konfederacija.
async function executeConfederationRightsDemand(simulationId, decision) {
  const { memberId, memberName, contributionPercent, rules } = decision.payload;
  const membership = await findConfederationMembership(simulationId, Number(memberId));
  if (!membership || membership.confederationId !== decision.stateId) {
    throw conflictError('Republika više nije članica ove konfederacije.', 'confederation_member_missing');
  }
  const existingRules = await findMemberRules(simulationId, Number(memberId));
  let normalizedRules;
  if (rules) {
    const weaponLimits = rules.weaponLimits && typeof rules.weaponLimits === 'object' && !Array.isArray(rules.weaponLimits)
      ? { ...effectiveWeaponLimits(existingRules), ...rules.weaponLimits }
      : rules.weaponLimits;
    const normalized = normalizeMemberRules({
      ...existingRules,
      ...rules,
      weaponLimits,
      // Ne resetuj kontinuum stava pri prihvatu prava (REQ-SW-669).
      powerBias: existingRules?.powerBias ?? membership.powerBias,
      independenceDesire: existingRules?.independenceDesire ?? membership.independenceDesire
    });
    if (normalized.error) throw conflictError(normalized.error, 'confederation_rules_invalid');
    normalizedRules = normalized.rules;
  }
  const parts = [];
  if (contributionPercent !== null && contributionPercent !== undefined) {
    await updateConfederationContribution(simulationId, Number(memberId), Number(contributionPercent));
    parts.push(`doprinos ${contributionPercent}%`);
  }
  if (normalizedRules) {
    await saveMemberRules(simulationId, decision.stateId, Number(memberId), normalizedRules);
    parts.push(describeRightsDemand({ rules: normalizedRules }));
  }
  if (!parts.length) throw conflictError('Zahtjev nema izmjena.', 'confederation_demand_empty');
  return `Prihvaćen zahtjev ${memberName}: ${parts.join('; ')}.`;
}

const CABINET_DECISION_EXECUTORS = Object.freeze({
  credit_request: executeCredit,
  credit_offer: executeCredit,
  confederation_join: executeConfederationJoin,
  // Ustanici prihvataju ponudu prijema konfederacije (REQ-SW-806).
  confederation_admission_offer: executeAdmissionOffer,
  // Dogovor republika o zajednickom izlasku nastaje samo kad ga igrac prihvati (Issue #371).
  secession_pact_offer: executeSecessionPactOffer,
  // Glas clanice koju vodi igrac (REQ-SW-733): samo se biljezi, broji ga prijem.
  confederation_join_vote: async (_simulationId, decision) => `Glas ZA prijem: ${decision.payload.memberName}.`,
  // Glas igraca-clanice o nezavisnosti (REQ-SW-802): potvrda = mirni razlaz; odbijanje = rat (bez izvrsioca).
  independence_vote: async (_simulationId, decision) => `Glas ZA mirni razlaz: ${decision.payload.republicName}.`,
  confederation_rights_demand: executeConfederationRightsDemand,
  confederation_rights_propose: executeConfederationRightsPropose,
  // Depesa sa odgovorom KF samo se procita (REQ-SW-664).
  confederation_rights_answer: async () => 'Odgovor pročitan.',
  // Depesa sa odgovorom na ponudu sporazuma samo se procita (REQ-SW-681).
  treaty_offer_answer: async () => 'Odgovor pročitan.',
  // Depesa o penziji ministra samo se procita (REQ-SW-1181).
  [MINISTER_RETIRED_KIND]: async () => 'Obavještenje pročitano.'
});

export { CABINET_DECISION_EXECUTORS };
