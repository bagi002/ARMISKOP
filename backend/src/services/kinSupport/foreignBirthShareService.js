import {
  MAX_BIRTH_SHARE_POINTS_PER_ACTION,
  STATE_EXPENSE,
  raiseBirthShare,
  resolveForeignBirthShareCost
} from '../../../../shared/economy/index.js';
import { resolveGovernmentCostFactors } from '../../../../shared/government/index.js';
import { loadCityBirthShares, saveBirthShares } from '../../repositories/nationality/cityBirthShareRepository.js';
import { debitStateBudget } from '../../repositories/simulationCityRepository.js';
import { loadStateGovernmentBonuses } from '../../repositories/simulationGovernmentBonusRepository.js';
import { budgetShortageMessage } from '../../repositories/simulationStateBudgetPotRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import { loadCityOrThrow, loadEconomySimulation } from '../simulationEconomyService.js';
import { conflictError, validationError } from '../warErrors.js';
import { isForeignCity, loadSponsor } from './kinSupportContext.js';

const FULL_SHARE = 99.9999;

// Svoja nacionalnost u tudjem gradu: ista formula x 3, iz kase Spoljne obaveze platioca (REQ-SW-650, Issue #269).
async function investForeignBirthShare(simulationIdValue, stateIdValue, payload) {
  const points = payload?.points;
  if (!Number.isInteger(points) || points < 1 || points > MAX_BIRTH_SHARE_POINTS_PER_ACTION) {
    throw validationError(`Poeni moraju biti cijeli broj 1-${MAX_BIRTH_SHARE_POINTS_PER_ACTION}.`, 'invalid_birth_share_points');
  }
  const { id } = await loadEconomySimulation(simulationIdValue);
  return runExclusive(() => withTransaction(async () => {
    const payer = await loadSponsor(id, stateIdValue);
    const city = await loadCityOrThrow(id, payload?.cityId);
    if (!(await isForeignCity(id, payer, city))) {
      throw conflictError('Za svoj grad koristi ulaganje na stranici grada, po obicnoj cijeni.', 'city_not_foreign');
    }
    const shares = await loadCityBirthShares(city.id);
    const current = shares.get(payer.nationalityId) ?? 0;
    if (current >= FULL_SHARE) throw conflictError('Udio ove nacionalnosti u rodjenima je vec 100%.', 'birth_share_full');
    const factor = resolveGovernmentCostFactors(await loadStateGovernmentBonuses(payer.id)).infrastructure;
    const cost = resolveForeignBirthShareCost(current, city.population, points) * factor;
    const category = STATE_EXPENSE.KIN_BIRTH_INVESTMENT;
    if (!(await debitStateBudget(payer.id, cost, category))) {
      throw conflictError(`Nema dovoljno sredstava za ulaganje u tudji grad. ${budgetShortageMessage(category)}`, 'insufficient_budget');
    }
    const next = raiseBirthShare(shares, payer.nationalityId, points);
    await saveBirthShares(id, city.id, next);
    return { cityId: city.id, percent: next.get(payer.nationalityId), cost };
  }));
}

export { investForeignBirthShare };
