import {
  assessUprisingLegitimacy, decideUprisingSettlement, isUprisingLosing, isUprisingSettlementDue
} from '../../../../shared/confederation/uprisingSettlementPolicy.js';
import { normalizeMandateParams } from '../../../../shared/government/index.js';
import { findConfederationMembership, insertConfederationMember } from '../../repositories/cabinet/cabinetLookupRepository.js';
import { listConfederationUprisings } from '../../repositories/confederation/uprisingConfederationRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { listTerritoryHistory } from '../../repositories/premier/premierWarRepository.js';
import { applyStateNameScheduleTurn } from '../stateNames/stateNameScheduleService.js';

// Rjesenje predugog rata ustanka (REQ-SW-796): konfederacija nudi mir po trenutnom drzanju teritorije
// uz prijem ustanika; AI strane odgovaraju po legitimitetu ustanka (REQ-SW-795), igrac odlucuje sam.

// uprising: red iz listConfederationUprisings. Vraca legitimitet i da li je rat predug.
async function assessUprisingStanding(uprising) {
  const history = await listTerritoryHistory(uprising.rebelId, Math.max(0, Number(uprising.warStartTurn ?? 0) - 1));
  const legitimacy = assessUprisingLegitimacy({
    elapsedMonths: Number(uprising.elapsedMonths), heldCityCount: Number(uprising.heldCityCount), losing: isUprisingLosing(history)
  });
  return { ...legitimacy, settlementDue: isUprisingSettlementDue({ elapsedMonths: Number(uprising.elapsedMonths), legitimate: legitimacy.legitimate }) };
}

function buildSettlementTerms(uprising) {
  return { confederationId: uprising.confederationId, rebelStateId: uprising.rebelId, targetStateId: uprising.targetId };
}

// AI ustanici ili napadnuta clanica odgovaraju na rjesenje; null kada ponuda nije rjesenje ili drzava nije strana u ustanku.
async function decideUprisingSettlementConsent(simulationId, stateId, rawBody) {
  const terms = rawBody?.uprisingSettlement;
  if (!terms) return null;
  const role = Number(terms.rebelStateId) === stateId ? 'rebel' : Number(terms.targetStateId) === stateId ? 'target' : null;
  if (!role) return null;
  const [uprising] = await listConfederationUprisings(simulationId, { stateId: Number(terms.rebelStateId), activeOnly: true });
  if (!uprising || uprising.confederationId !== Number(terms.confederationId)) {
    return { accept: false, reason: 'ustanak vise nije na teritoriji konfederacije' };
  }
  return decideUprisingSettlement({ role, ...await assessUprisingStanding(uprising) });
}

// Poslije potpisanog mira: ustanici ulaze u konfederaciju sa teritorijom koju drze. Doprinos je onaj koji bi
// ustanici sami ponudili pri pristupu (foreign.confederation), pa se ekonomska pravila ne mijenjaju.
// Vraca poruku za hroniku pregovora ili null kada prijem vise nije moguc.
async function admitUprisingSettlement(simulationId, round) {
  const terms = round.body?.uprisingSettlement;
  if (!terms || Number(round.senderStateId) !== Number(terms.confederationId)) return null;
  const rebelId = Number(terms.rebelStateId);
  const [uprising] = await listConfederationUprisings(simulationId, { stateId: rebelId, confederationId: Number(terms.confederationId) });
  if (!uprising || await findConfederationMembership(simulationId, rebelId)) return null;
  const option = await loadMandateOptionState(rebelId, 'foreign.confederation', 'foreign');
  const { contributionPercent } = normalizeMandateParams('foreign.confederation', option.params);
  await insertConfederationMember(simulationId, uprising.confederationId, rebelId, Number(contributionPercent));
  await applyStateNameScheduleTurn(simulationId, rebelId);
  return `Ustanici su primljeni u konfederaciju ${uprising.confederationName} (doprinos ${contributionPercent}%).`;
}

export { admitUprisingSettlement, assessUprisingStanding, buildSettlementTerms, decideUprisingSettlementConsent };
