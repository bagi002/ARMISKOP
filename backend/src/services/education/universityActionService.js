import {
  MAX_UNIVERSITY_XP_PER_ACTION,
  pickDefaultUniversityName,
  resolveUniversityBuildCost,
  resolveUniversityInvestmentCost
} from '../../../../shared/education/index.js';
import { STATE_EXPENSE } from '../../../../shared/economy/stateExpensePolicy.js';
import { isCityOccupied } from '../../models/simulationCityOccupationModel.js';
import { debitStateBudget, findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import {
  findCityUniversity,
  insertUniversity,
  listCityUniversities,
  updateUniversityDetails,
  updateUniversityXp
} from '../../repositories/simulationUniversityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { buildCityRecord, loadCityOrThrow, loadEconomySimulation } from '../simulationEconomyService.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { conflictError, notFoundError } from '../warErrors.js';
import { normalizeUniversityBuild, normalizeUniversityUpdate, normalizeUniversityXpPoints } from './universityValidation.js';
import { budgetShortageMessage } from '../../repositories/simulationStateBudgetPotRepository.js';
import { resolveInvestmentPayer } from '../confederationInvestmentPayer.js';
import { UNIVERSITY_CONTROL, resolveUniversityControl } from '../../../../shared/confederation/universityControlPolicy.js';
import { saveUniversityGuidance } from '../../repositories/education/educationFocusRepository.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';

async function chargeState(stateId, amount, actionLabel) {
  if (!(await debitStateBudget(stateId, amount, STATE_EXPENSE.UNIVERSITY_INVESTMENT))) {
    throw conflictError(`Nema dovoljno sredstava za ${actionLabel}. ${budgetShortageMessage(STATE_EXPENSE.UNIVERSITY_INVESTMENT)}`, 'insufficient_budget');
  }
}

async function runUniversityAction(simulationIdValue, cityIdValue, action) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const city = await loadCityOrThrow(simulation.id, cityIdValue);
  await withTransaction(() => action(simulation, city));
  return buildCityRecord(simulation, city.id);
}

async function loadUniversityOrThrow(city, universityIdValue) {
  const university = await findCityUniversity(city.id, parsePositiveInteger(universityIdValue, 'ID univerziteta'));
  if (!university) throw notFoundError('Univerzitet nije pronađen u ovom gradu.', 'university_not_found');
  return university;
}

// Gradnja: 150.000, svaki postojeci univerzitet u gradu poskupljuje sledeci za 50%; ne u okupiranom gradu.
function buildCityUniversity(simulationId, cityId, payload) {
  return runUniversityAction(simulationId, cityId, async (simulation, city) => {
    if (isCityOccupied(await findSimulationMap(simulation.id), city)) {
      throw conflictError('Univerzitet se ne može graditi u okupiranom gradu.', 'city_occupied');
    }
    const existing = await listCityUniversities(city.id);
    const { name, skillWeights } = normalizeUniversityBuild(payload, pickDefaultUniversityName(city.name, existing.length));
    const payerId = await resolveInvestmentPayer(simulation.id, city, payload);
    await chargeState(payerId, resolveUniversityBuildCost(existing.length), 'izgradnju univerziteta');
    await insertUniversity(simulation.id, city.id, {
      name, skillWeights, turnNumber: await findSimulationTurnNumber(simulation.id), builderStateId: payerId
    });
  });
}

function investCityUniversity(simulationId, cityId, universityId, payload) {
  const points = normalizeUniversityXpPoints(payload, MAX_UNIVERSITY_XP_PER_ACTION);
  return runUniversityAction(simulationId, cityId, async (simulation, city) => {
    const university = await loadUniversityOrThrow(city, universityId);
    const payerId = await resolveInvestmentPayer(simulation.id, city, payload);
    await chargeState(payerId, resolveUniversityInvestmentCost(points), 'ulaganje u univerzitet');
    await updateUniversityXp(university.id, university.xp + points);
  });
}

// Konfederacija (payer=confederation) mijenja univerzitet članice, ali ne usmjerenje autonomnih univerziteta (REQ-SW-1322).
// Vraca ID konfederacije kad clanici pod smjernicama zadaje usmjerenje: to je njena smjernica za taj univerzitet (REQ-SW-1505).
async function resolveFocusingConfederation(simulationId, city, payload) {
  if (payload?.payer !== 'confederation') return null;
  const confederationId = await resolveInvestmentPayer(simulationId, city, payload);
  if (payload.skillWeights === undefined) return null;
  const control = resolveUniversityControl(await findMemberRules(simulationId, city.stateId));
  if (control === UNIVERSITY_CONTROL.AUTONOMOUS) {
    throw conflictError('Univerziteti republike su autonomni: konfederacija ne mijenja njihovo usmjerenje.', 'university_autonomous');
  }
  return control === UNIVERSITY_CONTROL.GUIDED ? confederationId : null;
}

function updateCityUniversity(simulationId, cityId, universityId, payload) {
  return runUniversityAction(simulationId, cityId, async (simulation, city) => {
    const university = await loadUniversityOrThrow(city, universityId);
    const confederationId = await resolveFocusingConfederation(simulation.id, city, payload);
    const details = normalizeUniversityUpdate(payload, university);
    await updateUniversityDetails(university.id, details);
    if (confederationId) await saveUniversityGuidance(university.id, confederationId, details.skillWeights);
  });
}

export { buildCityUniversity, investCityUniversity, updateCityUniversity };
