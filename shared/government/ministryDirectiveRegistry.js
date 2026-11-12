import { EDUCATION_DIRECTIVE_POLICY } from './educationDirectivePolicy.js';
import { planEducationMinister } from './educationMinisterPlanner.js';
import { INDUSTRY_DIRECTIVE_POLICY } from './industryDirectivePolicy.js';
import { planIndustryMinister } from './industryMinisterPlanner.js';
import { INFRASTRUCTURE_DIRECTIVE_POLICY } from './infrastructureDirectivePolicy.js';
import { planInfrastructureMinister } from './infrastructureMinisterPlanner.js';

// Ministarstva ciji ministar sam upravlja kasom (REQ-SW-312..314): pravila mandata, planer i kasa.
// input = { cities, pot, upkeep? } iz odgovora mandata; isti planer koriste potez i pregled u UI-u.
const MINISTRY_DIRECTIVES = Object.freeze({
  industry: {
    ministry: 'industry',
    potLabel: 'Industrija',
    policy: INDUSTRY_DIRECTIVE_POLICY,
    plan: (input, directive) => planIndustryMinister({ ...input, directive })
  },
  infrastructure: {
    ministry: 'infrastructure',
    potLabel: 'Infrastruktura',
    policy: INFRASTRUCTURE_DIRECTIVE_POLICY,
    plan: (input, directive) => planInfrastructureMinister({ ...input, directive })
  },
  education: {
    ministry: 'education',
    potLabel: 'Obrazovanje',
    policy: EDUCATION_DIRECTIVE_POLICY,
    plan: (input, directive) => planEducationMinister({ ...input, directive })
  }
});

const MANAGED_MINISTRIES = Object.freeze(Object.keys(MINISTRY_DIRECTIVES));

function findMinistryDirectiveSpec(ministry) {
  return MINISTRY_DIRECTIVES[ministry] ?? null;
}

function normalizeMinistryDirective(ministry, input) {
  return findMinistryDirectiveSpec(ministry).policy.normalize(input);
}

function planMinistry(ministry, input, directive) {
  const spec = findMinistryDirectiveSpec(ministry);
  return spec.plan(input, spec.policy.normalize(directive));
}

export { MANAGED_MINISTRIES, MINISTRY_DIRECTIVES, findMinistryDirectiveSpec, normalizeMinistryDirective, planMinistry };
