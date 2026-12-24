import { resolveUniversityBuildCost } from '../../../shared/education/index.js';
import { formatEur } from './cityEconomyUi';
import { resolveSpendBudget } from './stateBudgetSpendUi';

function withQuery(path, query) {
  return `${path}${path.includes('?') ? '&' : '?'}${query}`;
}

// Šta igrač može da uradi u izabranom gradu (REQ-SW-1457): gradnja sa cijenom ili razlog zašto nije moguća.
// `fund` je kasa države sa ove stranice; izostaje kad plaća neko drugi.
function describeCityUniversity({ city, path, canOpen, state, isStatePaying = true }) {
  const count = Number(city.universityCount) || 0;
  const cost = resolveUniversityBuildCost(count);
  const listPath = path ? withQuery(path, 'tab=universities') : '';
  const fund = isStatePaying && canOpen ? resolveSpendBudget(state.budgetPots, 'university', state.budget) : null;
  let reason = null;
  if (!canOpen) reason = 'Ovim gradom upravlja druga država, pa u njemu ne možeš graditi.';
  else if (city.isOccupied) reason = 'Grad je okupiran. Univerzitet se može graditi tek kad okupacija prestane.';
  else if (fund && fund.amount < cost) reason = `U kasi nedostaje ${formatEur(cost - fund.amount)}.`;
  return { count, cost, fund, listPath, reason, buildPath: canOpen && !city.isOccupied ? withQuery(path, 'tab=universities&university=new') : '' };
}

export { describeCityUniversity };
