import { ENGINEER_SKILLS } from '../education/engineerSkillPolicy.js';
import { collectParamLabels, flagSpec, numberSpec } from '../military/optionParamSpecs.js';
import { MAX_RATIONALIZATION_BOOST } from './laborMarketPolicy.js';

// Usmerenje univerziteta prema potrebama (REQ-SW-452). Efekat vjestine u fabrici je Max x (1 - e^(-S / K)):
// korist sledeceg inzenjera je (Max / K) x e^(-S / K), gdje je S prosjecan zbir nivoa te vjestine po fabrici drzave.
// Korist racionalizacije se mnozi stanjem trzista rada (REQ-SW-522/553, resolveRationalizationFactor).
const EDUCATION_OPTION_SPECS = Object.freeze([
  {
    key: 'education.focus',
    label: 'Usmjerenje univerziteta',
    summary: 'Podešava težine vještina na univerzitetima države prema tome koja vještina najviše fali fabrikama (zaposleni i nezaposleni inženjeri države); racionalizaciju gasi dok ima nezaposlenih, a pri nezaposlenosti do 0,5% stavlja profil racionalizacije na maksimum (najjači signal). Kad u naučnim centrima ima praznih mjesta, usmjerava i na struke kojih fali.',
    paramSpecs: [
      numberSpec('minWeight', 'Najmanja težina vještine', 0, 10, 1, 1),
      numberSpec('changeThreshold', 'Mijenja kada se težina razlikuje bar', 1, 10, 1, 2),
      flagSpec('includeUnemployed', 'Računa i nezaposlene inženjere', true),
      numberSpec('rationalizationUnemploymentPercent', 'Racionalizacija tek ispod nezaposlenosti (0 = uvijek)', 0, 50, 1, 5, '%')
    ]
  }
]);

const EDUCATION_RUN_ORDER = Object.freeze(['education.focus']);
const EDUCATION_PARAM_LABELS = Object.freeze(collectParamLabels(EDUCATION_OPTION_SPECS));
const MAX_WEIGHT = 10;
const FULL_RATIONALIZATION_FACTOR = 1 + MAX_RATIONALIZATION_BOOST;

// levelBySkill: { vjestina: zbir nivoa inzenjera drzave }; factoryCount: broj fabrika drzave.
// Pri punom mnozilacu (nezaposlenost do 0,5%) profil ide cijeli na racionalizaciju (REQ-SW-553).
function resolveNeededSkillWeights(levelBySkill, factoryCount, params, { rationalizationFactor = 1 } = {}) {
  if (rationalizationFactor >= FULL_RATIONALIZATION_FACTOR) {
    return Object.fromEntries(ENGINEER_SKILLS.map((skill) => [
      skill.key, skill.key === 'rationalization' ? MAX_WEIGHT : params.minWeight
    ]));
  }
  const factories = Math.max(1, factoryCount);
  const gains = ENGINEER_SKILLS.map((skill) => ({
    key: skill.key,
    gain: (skill.max / skill.k) * Math.exp(-((levelBySkill[skill.key] ?? 0) / factories) / skill.k)
      * (skill.key === 'rationalization' ? rationalizationFactor : 1)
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
