import {
  MAX_BIRTH_SHARE_POINTS_PER_ACTION,
  STATE_EXPENSE,
  raiseBirthShare,
  resolveBirthShareInvestmentCost
} from '../../../../shared/economy/index.js';
import { resolveGovernmentCostFactors } from '../../../../shared/government/index.js';
import { loadCityBirthShares, saveBirthShares } from '../../repositories/nationality/cityBirthShareRepository.js';
import { findTitularNationalityId } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { debitStateBudget } from '../../repositories/simulationCityRepository.js';
import { loadStateGovernmentBonuses } from '../../repositories/simulationGovernmentBonusRepository.js';
import { budgetShortageMessage } from '../../repositories/simulationStateBudgetPotRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import { resolveInvestmentPayer } from '../confederationInvestmentPayer.js';
import { buildCityRecord, loadCityOrThrow, loadEconomySimulation } from '../simulationEconomyService.js';
import { conflictError, validationError } from '../warErrors.js';

const FULL_SHARE = 99.9999;

// Ulaganje u udio rodjenih (REQ-SW-642): drzava koja drzi grad (ili njena konfederacija) podize svoju titularnu
// naciju do 100%, iz kase infrastrukture i uz isti popust vlade kao infrastruktura.
async function investCityBirthShare(simulationIdValue, cityIdValue, payload) {
  const points = payload?.points;
  if (!Number.isInteger(points) || points < 1 || points > MAX_BIRTH_SHARE_POINTS_PER_ACTION) {
    throw validationError(`Poeni moraju biti cijeli broj 1-${MAX_BIRTH_SHARE_POINTS_PER_ACTION}.`, 'invalid_birth_share_points');
  }
  const simulation = await loadEconomySimulation(simulationIdValue);
  await runExclusive(() => withTransaction(async () => {
    const city = await loadCityOrThrow(simulation.id, cityIdValue);
    const payerId = await resolveInvestmentPayer(simulation.id, city, payload);
    const nationalityId = await findTitularNationalityId(simulation.id, payerId);
    if (!nationalityId) throw conflictError('Drzava koja ulaze nema titularnu nacionalnost.', 'nationality_missing');
    const shares = await loadCityBirthShares(city.id);
    const current = shares.get(nationalityId) ?? 0;
    if (current >= FULL_SHARE) throw conflictError('Udio ove nacionalnosti u rodjenima je vec 100%.', 'birth_share_full');
    const factor = resolveGovernmentCostFactors(await loadStateGovernmentBonuses(payerId)).infrastructure;
    const cost = resolveBirthShareInvestmentCost(current, city.population, points) * factor;
    const category = STATE_EXPENSE.INFRASTRUCTURE_INVESTMENT;
    if (!(await debitStateBudget(payerId, cost, category))) {
      throw conflictError(`Nema dovoljno sredstava za ulaganje u udio rodjenih. ${budgetShortageMessage(category)}`, 'insufficient_budget');
    }
    await saveBirthShares(simulation.id, city.id, raiseBirthShare(shares, nationalityId, points));
  }));
  const city = await loadCityOrThrow(simulation.id, cityIdValue);
  return buildCityRecord(simulation, city.id);
}

export { investCityBirthShare };
