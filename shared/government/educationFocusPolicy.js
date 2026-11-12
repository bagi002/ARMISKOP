import { ENGINEER_SKILLS } from '../education/engineerSkillPolicy.js';
import { collectParamLabels, flagSpec, numberSpec } from '../military/optionParamSpecs.js';

// Usmerenje univerziteta prema potrebama (REQ-SW-452). Efekat vjestine u fabrici je Max x (1 - e^(-S / K)):
// korist sledeceg inzenjera je (Max / K) x e^(-S / K), gdje je S prosjecan zbir nivoa te vjestine po fabrici drzave.
const EDUCATION_OPTION_SPECS = Object.freeze([
  {
    key: 'education.focus',
    label: 'Usmerenje univerziteta',
    summary: 'Podesava tezine vjestina na univerzitetima drzave prema tome koja vjestina najvise fali fabrikama (zaposleni i nezaposleni inzenjeri drzave).',
    paramSpecs: [
      numberSpec('minWeight', 'Najmanja tezina vjestine', 0, 10, 1, 1),
      numberSpec('changeThreshold', 'Mijenja kada se tezina razlikuje bar', 1, 10, 1, 2),
      flagSpec('includeUnemployed', 'Racuna i nezaposlene inzenjere', true)
    ]
  }
]);

const EDUCATION_RUN_ORDER = Object.freeze(['education.focus']);
const EDUCATION_PARAM_LABELS = Object.freeze(collectParamLabels(EDUCATION_OPTION_SPECS));
const MAX_WEIGHT = 10;

// levelBySkill: { vjestina: zbir nivoa inzenjera drzave }; factoryCount: broj fabrika drzave.
function resolveNeededSkillWeights(levelBySkill, factoryCount, params) {
  const factories = Math.max(1, factoryCount);
  const gains = ENGINEER_SKILLS.map((skill) => ({
    key: skill.key, gain: (skill.max / skill.k) * Math.exp(-((levelBySkill[skill.key] ?? 0) / factories) / skill.k)
  }));
  const top = Math.max(...gains.map((entry) => entry.gain));
  return Object.fromEntries(gains.map((entry) => [
    entry.key, Math.max(params.minWeight, Math.round(top > 0 ? MAX_WEIGHT * entry.gain / top : MAX_WEIGHT))
  ]));
}

function weightsDiffer(current, target, threshold) {
  return ENGINEER_SKILLS.some((skill) => Math.abs((current?.[skill.key] ?? 0) - target[skill.key]) >= threshold);
}

export { EDUCATION_OPTION_SPECS, EDUCATION_PARAM_LABELS, EDUCATION_RUN_ORDER, resolveNeededSkillWeights, weightsDiffer };
