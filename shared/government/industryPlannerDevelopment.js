import { resolveDevelopmentCompanyInvestmentCost } from '../economy/developmentCompanyPolicy.js';
import { planDevelopmentSteps } from './developmentMinisterPolicy.js';
import { xpToKeepLevel } from './industryPlannerMath.js';

// Cilj "Razvojne kompanije" ministra industrije (REQ-SW-1639): prvo čuva nivo kompanija u kojima ljudi rade, pa otvara
// i diže mjesta za inženjere koji čekaju posao.
const xpPrice = () => resolveDevelopmentCompanyInvestmentCost(1);

function spend(plan, action) {
  plan.remaining -= action.cost;
  plan.actions.push({ jobs: 0, gain: 0, xp: 0, ...action });
}

function keepCompanies(plan, goalKey) {
  plan.cities.forEach((city) => (city.developmentCompanies ?? []).forEach((company) => {
    if (!(company.engineers ?? []).length) return;
    // Energetika usporava pad i kompanijama (decayFactor grada).
    const xp = xpToKeepLevel({ ...company, xpPointCost: xpPrice(), decayReduction: 1 - (city.decayFactor ?? 1) });
    const cost = resolveDevelopmentCompanyInvestmentCost(xp);
    if (xp <= 0 || cost > plan.remaining + 1e-6) return;
    company.xp += xp;
    spend(plan, {
      type: 'invest_development', goal: goalKey, reason: `${company.name}: nivo ${company.level} ostaje`, cityId: city.id,
      cityName: city.name, companyId: company.id, factoryName: company.name, xp, cost, levelBefore: company.level, levelAfter: company.level
    });
  }));
}

function runDevelopment(plan, goal, goalKey = 'development') {
  keepCompanies(plan, goalKey);
  const pool = plan.cities.flatMap((city) => city.spareEngineers ?? []);
  const taken = new Set();
  const cities = plan.cities.map((city) => ({ ...city, isPriority: plan.isPriority(city.id) }));
  planDevelopmentSteps(cities, pool, {
    accept: (step) => step.cost <= plan.remaining + 1e-6 && step.cost / step.net <= goal.threshold,
    onStep: (step) => {
      const city = plan.cities.find((entry) => entry.id === step.cityId);
      step.engineers.forEach((engineer) => taken.add(engineer));
      const reason = `${step.engineers.length} inženjera čeka posao (+${Math.round(step.gain)} EUR po potezu)`;
      const place = { goal: goalKey, reason, cityId: city.id, cityName: city.name, cost: step.cost, gain: step.gain };
      if (step.kind === 'build') {
        spend(plan, { ...place, type: 'build_development', typeKey: step.typeKey, factoryName: step.typeLabel, levelBefore: 0, levelAfter: 1 });
        city.developmentCompanies.push({ id: null, isNew: true, typeKey: step.typeKey, name: step.typeLabel, level: 1, xp: 0, engineers: step.engineers });
        return;
      }
      spend(plan, {
        ...place, type: 'invest_development', companyId: step.company.id, factoryName: step.company.name, xp: step.xp,
        levelBefore: step.level - 1, levelAfter: step.level
      });
      const company = city.developmentCompanies.find((entry) => entry.id === step.company.id);
      Object.assign(company, { xp: company.xp + step.xp, level: step.level, engineers: [...company.engineers, ...step.engineers] });
    }
  });
  plan.cities.forEach((city) => { city.spareEngineers = (city.spareEngineers ?? []).filter((engineer) => !taken.has(engineer)); });
}

export { runDevelopment };
