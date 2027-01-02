import { formatEur } from './cityEconomyUi';
import { findMinistryDirectiveSpec, normalizeMinistryDirective, prioritizeIndustryGoals, resolveMinisterBudget } from './governmentEngine';
import { GOAL_RULES, PLAN_TEXT } from './ministryDirectiveText';

// Prikaz mandata ministra (REQ-SW-312..314): pravila recima, sazetak plana, akcije i polja po ministarstvu.
const MONEY_FIELDS = Object.freeze({
  industry: [
    { key: 'maxPerFactory', label: 'Najviše u jednu fabriku', description: 'Da ministar ne potroši sve na jednu fabriku.', unlimitedAtZero: true },
    { key: 'maxNewFactoryCost', label: 'Najviše za novu fabriku', description: 'Skuplju fabriku od ovoga neće graditi.' }
  ],
  infrastructure: [
    { key: 'maxPerCity', label: 'Najviše u jedan grad', description: 'Da ministar rasporedi novac na više gradova.', unlimitedAtZero: true }
  ],
  education: [
    { key: 'maxPerUniversity', label: 'Najviše u jedan univerzitet', description: 'Da ministar ne potroši sve na jedan univerzitet.', unlimitedAtZero: true }
  ]
});

function goalRule(ministry, goal) {
  const meta = findMinistryDirectiveSpec(ministry).policy.findGoal(goal.key);
  const rule = GOAL_RULES[ministry]?.[goal.key];
  if (!rule) return goal.enabled ? meta?.label ?? goal.key : `Ne radi: ${meta?.label ?? goal.key}`;
  const threshold = goal.threshold ?? meta?.threshold?.value;
  return goal.enabled ? rule.on(threshold) : rule.off;
}

// Pravila mandata kao dve liste recenica; ukljuceni ciljevi idu redom prioriteta.
function describeDirective(ministry, directive, input) {
  const normalized = normalizeMinistryDirective(ministry, directive);
  const potLabel = findMinistryDirectiveSpec(ministry).potLabel;
  const goals = ministry === 'industry' ? prioritizeIndustryGoals(normalized.goals) : normalized.goals;
  const does = goals.filter((goal) => goal.enabled).map((goal) => goalRule(ministry, goal));
  const doesNot = normalized.goals.filter((goal) => !goal.enabled).map((goal) => goalRule(ministry, goal));
  if (normalized.investSurplus) {
    does.push('Može ulagati višak i poslije ciljeva stila, kada uslovi mandata to dozvole');
  } else {
    doesNot.push('Ne ulaže višak poslije izvršavanja ciljeva');
  }
  const money = `Čim stigne prihod poteza, troši najviše ${normalized.budgetSharePercent}% budžeta ${potLabel} (ovog poteza oko ${formatEur(resolveMinisterBudget(normalized, input.pot))})`;
  does.push(normalized.reserve > 0 ? `${money}, a ${formatEur(normalized.reserve)} ostavlja u rezervi` : money);
  if (ministry === 'education' && input.upkeep > 0) does.push(`Uvijek ostavlja ${formatEur(input.upkeep)} za održavanje univerziteta`);
  if (input.nation) does.push(`Do ${Math.round(input.nation.potShare * 100)}% tog iznosa prvo ulaže u rođene svoje nacije, dok nije većina u gradovima države (sada ${input.nation.sharePercent.toFixed(1)}%)`);
  if (normalized.skipOccupied || ministry === 'education') doesNot.push('Ne ulaže u okupirane gradove');
  if (normalized.skipUprisingRisk) doesNot.push(`Ne ulaže gdje je naših manje od ${normalized.uprisingRiskPercent}%`);
  if (normalized.excludedCityIds.length) doesNot.push(`Ne ulaze u ${normalized.excludedCityIds.length} isključena grada`);
  return { does, doesNot };
}

// Plan ili izvještaj sažet po ciljevima: broj akcija, gradovi, radna mesta, dobit, poeni, diplomci i trosak.
function summarizePlan(ministry, plan) {
  const groups = new Map();
  (plan?.actions ?? []).forEach((action) => {
    const group = groups.get(action.goal) ?? { goal: action.goal, count: 0, cost: 0, jobs: 0, gain: 0, points: 0, graduates: 0, cityIds: new Set() };
    group.count += 1;
    group.cost += Number(action.cost) || 0;
    group.jobs += Number(action.jobs) || 0;
    group.gain += Number(action.gain) || 0;
    group.points += Number(action.points) || 0;
    group.graduates += Number(action.graduates) || 0;
    group.cityIds.add(action.cityId);
    groups.set(action.goal, group);
  });
  return [...groups.values()].map((group) => {
    const summary = { ...group, cities: group.cityIds.size };
    return { ...summary, text: (PLAN_TEXT[ministry]?.[group.goal] ?? ((g) => `${g.count} akcija`))(summary) };
  });
}

// Naslov i detalj jedne akcije ministra.
function describeAction(ministry, action) {
  const level = action.levelAfter > action.levelBefore ? ` · nv. ${action.levelBefore} → ${action.levelAfter}` : '';
  if (action.type === 'birth_share') {
    return { title: action.cityName, detail: `udio rođenih ${action.levelBefore.toFixed(1)}% → ${action.levelAfter.toFixed(1)}%` };
  }
  if (ministry === 'infrastructure') {
    return { title: action.cityName, detail: `+${action.points.toFixed(1)} (${action.levelBefore.toFixed(1)} → ${action.levelAfter.toFixed(1)})` };
  }
  if (ministry === 'education') {
    if (action.type === 'build_center') return { title: `${action.centerName} (${action.cityName})`, detail: 'gradnja naučnog centra' };
    if (action.type === 'invest_center') return { title: `${action.centerName} (${action.cityName})`, detail: `${action.xp} XP` };
    if (action.type === 'build') return { title: `Novi univerzitet u gradu ${action.cityName}`, detail: 'gradnja' };
    return { title: `${action.universityName} (${action.cityName})`, detail: `${action.xp} XP${level}` };
  }
  if (action.type === 'build_development') return { title: `Nova razvojna kompanija u gradu ${action.cityName}`, detail: action.factoryName };
  if (action.type === 'build') return { title: `Nova fabrika u gradu ${action.cityName}`, detail: 'gradnja' };
  return { title: `${action.factoryName} (${action.cityName})`, detail: `${action.xp} XP${level}` };
}

// Kratak opis grada u listi filtera, prema onome sto ministar gleda.
function describeCity(ministry, city) {
  const own = `naših ${Math.round(city.ownSharePercent)}%`;
  if (ministry === 'infrastructure') return `infrastruktura ${city.infrastructure.toFixed(1)} · ${own}`;
  if (ministry === 'education') return `${city.universities.length} univerziteta · ${own}`;
  return `nezaposlenost ${Number(city.unemploymentPercent ?? 0).toFixed(1)}% · ${city.factories.length} fabrika · ${own}`;
}

export { MONEY_FIELDS, describeAction, describeCity, describeDirective, summarizePlan };
