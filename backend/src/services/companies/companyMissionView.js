import { resolveWeakestGoal } from '../../companies/agent/agentGoals.js';
import { GOAL_LEVERS } from '../../companies/agent/policyExperimentPolicy.js';
import { findParameterDefinition } from '../../companies/agentParameterCatalog.js';
import { GOAL_KEYS, findCompanyProfile, listProfileCategories } from '../../companies/companyProfiles.js';

// Misija kako je vide pravila (REQ-SW-156, REQ-SW-170): fokus kategorija, pozicije, profil proizvoda,
// nagib pocetnih parametara, tezine ciljeva i poluge kojima eksperiment popravlja najslabiji cilj. Tekst misije ne postoji.
function describeGoalLevers() {
  return Object.fromEntries(GOAL_KEYS.map((goal) => [goal, (GOAL_LEVERS[goal] ?? []).map(([key, direction]) => ({
    key, direction, label: findParameterDefinition(key)?.label ?? key
  }))]));
}

function describeTilt(profile) {
  return Object.entries(profile?.tilt ?? {}).map(([key, value]) => {
    const definition = findParameterDefinition(key);
    return { key, label: definition?.label ?? key, value: Number(value), templateValue: definition?.initial ?? null };
  });
}

function buildMissionProfile(company) {
  const profile = findCompanyProfile(company.code);
  return {
    code: company.missionCode,
    title: company.missionTitle,
    primaryCategory: profile?.primary ?? null,
    secondaryCategory: profile?.secondary ?? null,
    tertiaryCategory: profile?.tertiary ?? null,
    positions: profile?.positions ?? { primary: [], secondary: [] },
    categories: profile ? listProfileCategories(profile) : [],
    productMix: profile?.mix ?? 'balanced',
    tilt: describeTilt(profile),
    goalLevers: describeGoalLevers(),
    weakestGoal: resolveWeakestGoal(company.kpis ?? {}, company.goals)
  };
}

export { buildMissionProfile };
