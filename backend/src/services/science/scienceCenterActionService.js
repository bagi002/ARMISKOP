import {
  DEFAULT_TECHNOLOGY_BRANCH, SCIENCE_CENTER_BUILD_COST, isOpenTechnologyBranch, resolveScienceCenterInvestmentCost,
  resolveScienceCenterXpRoom
} from '../../../../shared/science/index.js';
import { STATE_EXPENSE } from '../../../../shared/economy/stateExpensePolicy.js';
import { isCityOccupied } from '../../models/simulationCityOccupationModel.js';
import { debitStateBudget, findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { budgetShortageMessage } from '../../repositories/simulationStateBudgetPotRepository.js';
import {
  insertScienceCenter, listCityScienceCenters, updateScienceCenterBranch, updateScienceCenterXp
} from '../../repositories/science/scienceCenterRepository.js';
import { findCityUniversity } from '../../repositories/simulationUniversityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { ensureObjectPayload } from '../simulationWarValidation.js';
import { resolveInvestmentPayer } from '../confederationInvestmentPayer.js';
import { buildCityRecord, loadCityOrThrow, loadEconomySimulation } from '../simulationEconomyService.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { conflictError, notFoundError, validationError } from '../warErrors.js';

// Gradnja, ulaganje i izbor grane naučnog centra (REQ-SW-1619); plaća kasa Obrazovanje, kao univerzitet.
async function chargeState(stateId, amount, actionLabel) {
  if (!(await debitStateBudget(stateId, amount, STATE_EXPENSE.SCIENCE_CENTER_INVESTMENT))) {
    throw conflictError(`Nema dovoljno sredstava za ${actionLabel}. ${budgetShortageMessage(STATE_EXPENSE.SCIENCE_CENTER_INVESTMENT)}`, 'insufficient_budget');
  }
}

async function runCenterAction(simulationIdValue, cityIdValue, action) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const city = await loadCityOrThrow(simulation.id, cityIdValue);
  await withTransaction(() => action(simulation, city));
  return buildCityRecord(simulation, city.id);
}

function requireBranch(value) {
  const branch = String(value ?? DEFAULT_TECHNOLOGY_BRANCH);
  if (!isOpenTechnologyBranch(branch)) throw validationError('Nepoznata grana istraživanja.', 'invalid_technology_branch');
  return branch;
}

async function loadCenterOrThrow(city, centerIdValue) {
  const id = parsePositiveInteger(centerIdValue, 'ID naučnog centra');
  const center = (await listCityScienceCenters(city.id)).find((entry) => entry.id === id);
  if (!center) throw notFoundError('Naučni centar nije pronađen u ovom gradu.', 'science_center_not_found');
  return center;
}

// Jedan centar po univerzitetu; ne u okupiranom gradu.
function buildScienceCenter(simulationId, cityId, universityIdValue, payload) {
  return runCenterAction(simulationId, cityId, async (simulation, city) => {
    if (isCityOccupied(await findSimulationMap(simulation.id), city)) {
      throw conflictError('Naučni centar se ne može graditi u okupiranom gradu.', 'city_occupied');
    }
    const university = await findCityUniversity(city.id, parsePositiveInteger(universityIdValue, 'ID univerziteta'));
    if (!university) throw notFoundError('Univerzitet nije pronađen u ovom gradu.', 'university_not_found');
    if ((await listCityScienceCenters(city.id)).some((center) => center.universityId === university.id)) {
      throw conflictError('Univerzitet već ima naučni centar.', 'science_center_exists');
    }
    const branch = requireBranch(payload?.branch);
    const payerId = await resolveInvestmentPayer(simulation.id, city, payload);
    await chargeState(payerId, SCIENCE_CENTER_BUILD_COST, 'izgradnju naučnog centra');
    await insertScienceCenter(simulation.id, city.id, {
      universityId: university.id, branch, turnNumber: await findSimulationTurnNumber(simulation.id), builderStateId: payerId
    });
  });
}

function investScienceCenter(simulationId, cityId, centerId, payload) {
  const points = Number(ensureObjectPayload(payload).points);
  return runCenterAction(simulationId, cityId, async (simulation, city) => {
    const center = await loadCenterOrThrow(city, centerId);
    const room = resolveScienceCenterXpRoom(center.xp, center.universityLevel);
    if (!Number.isInteger(points) || points < 1) {
      throw validationError('Broj XP poena centra mora biti pozitivan cijeli broj.', 'invalid_science_center_points');
    }
    if (points > room) {
      throw validationError(room > 0
        ? `Centar ne može preći nivo univerziteta: sada prima najviše ${room} XP poena.`
        : 'Centar je na nivou univerziteta. Prvo podigni univerzitet.', 'science_center_level_cap');
    }
    const payerId = await resolveInvestmentPayer(simulation.id, city, payload);
    await chargeState(payerId, resolveScienceCenterInvestmentCost(points), 'ulaganje u naučni centar');
    await updateScienceCenterXp(center.id, center.xp + points);
  });
}

function updateScienceCenter(simulationId, cityId, centerId, payload) {
  return runCenterAction(simulationId, cityId, async (simulation, city) => {
    const center = await loadCenterOrThrow(city, centerId);
    // Provjera platioca: konfederacija mijenja granu samo centra u gradu svoje članice.
    await resolveInvestmentPayer(simulation.id, city, payload);
    await updateScienceCenterBranch(center.id, requireBranch(ensureObjectPayload(payload).branch));
  });
}

export { buildScienceCenter, investScienceCenter, updateScienceCenter };
