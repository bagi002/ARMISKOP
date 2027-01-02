import { GOVERNMENT_POSTS, PREMIER_POST, resolvePostLabel } from './governmentCatalog.js';
import { MINISTRY_DIRECTIVES } from './ministryDirectiveRegistry.js';
import { GENERAL_OPTION_SPECS, defaultGeneralParams, normalizeGeneralParams } from '../military/generalOptions.js';
import { DEFENSE_OPTION_SPECS } from '../military/defenseOptions.js';
import { defaultSpecParams, normalizeSpecParams } from '../military/optionParamSpecs.js';
import { PREMIER_OPTION_SPECS } from './premierOptions.js';
import { FINANCE_OPTION_SPECS, INTERIOR_OPTION_SPECS } from './financeOptions.js';
import { FOREIGN_OPTION_SPECS } from './foreignOptions.js';
import { EDUCATION_OPTION_SPECS } from './educationFocusPolicy.js';

// Mandati v2 (REQ-SW-373): funkcije vlade i generali vojski; mandat = skup opcija sa prekidacem i parametrima.
const GENERAL_POST_PREFIX = 'general:';

// Parametri opcije ulaganja su mandat ministarstva bez prekidaca (prekidac je prekidac opcije).
function withoutEnabled({ enabled: _enabled, ...params }) {
  return params;
}

function directiveOption(key, ministry, label, summary) {
  const spec = MINISTRY_DIRECTIVES[ministry];
  return {
    key,
    post: ministry,
    label,
    summary,
    directiveMinistry: ministry,
    needsConfirmation: false,
    defaultParams: () => withoutEnabled(spec.policy.defaultDirective()),
    normalizeParams: (params) => withoutEnabled(spec.policy.normalize(params))
  };
}

// Opcije generala (REQ-SW-389): parametri i opisi forme su u shared/military/generalOptions.js.
function generalOption(spec) {
  return {
    key: spec.key,
    post: 'general',
    label: spec.label,
    summary: spec.summary,
    directiveMinistry: null,
    needsConfirmation: false,
    paramSpecs: spec.paramSpecs,
    defaultParams: () => defaultGeneralParams(spec.key),
    normalizeParams: (params) => normalizeGeneralParams(spec.key, params)
  };
}

// Opcije sa opisom parametara: ministar odbrane (REQ-SW-403), premijer (REQ-SW-410), finansije, unutrasnji
// i spoljni poslovi (REQ-SW-424, REQ-SW-434).
function specOption(post, spec) {
  return {
    key: spec.key,
    post,
    label: spec.label,
    summary: spec.summary,
    directiveMinistry: null,
    needsConfirmation: Boolean(spec.needsConfirmation),
    paramSpecs: spec.paramSpecs,
    defaultParams: () => defaultSpecParams(spec),
    normalizeParams: (params) => normalizeSpecParams(spec, params)
  };
}

const MANDATE_OPTIONS = Object.freeze([
  ...PREMIER_OPTION_SPECS.map((spec) => specOption(PREMIER_POST, spec)),
  directiveOption('industry.invest', 'industry', 'Ulaganje u fabrike i kompanije',
    'Svakog poteza troši kasu Industrija na fabrike i razvojne kompanije po ciljevima.'),
  directiveOption('infrastructure.build', 'infrastructure', 'Ulaganje u infrastrukturu',
    'Svakog poteza troši kasu Infrastruktura na infrastrukturu gradova po ciljevima.'),
  directiveOption('education.invest', 'education', 'Ulaganje u univerzitete i centre',
    'Svakog poteza troši kasu Obrazovanje na univerzitete i naučne centre po ciljevima. Dok je uključeno, granu centara bira vlada.'),
  ...EDUCATION_OPTION_SPECS.map((spec) => specOption('education', spec)),
  ...DEFENSE_OPTION_SPECS.map((spec) => specOption('defense', spec)),
  ...FINANCE_OPTION_SPECS.map((spec) => specOption('finance', spec)),
  ...INTERIOR_OPTION_SPECS.map((spec) => specOption('interior', spec)),
  ...FOREIGN_OPTION_SPECS.map((spec) => specOption('foreign', spec)),
  ...GENERAL_OPTION_SPECS.map(generalOption)
]);

const OPTION_BY_KEY = new Map(MANDATE_OPTIONS.map((option) => [option.key, option]));

function generalPost(armyId) {
  return `${GENERAL_POST_PREFIX}${Number(armyId)}`;
}

// { base: 'premier' | ministarstvo | 'general', armyId } ili null za nepoznatu funkciju.
function parseMandatePost(post) {
  const value = String(post ?? '');
  if (value.startsWith(GENERAL_POST_PREFIX)) {
    const armyId = Number(value.slice(GENERAL_POST_PREFIX.length));
    return Number.isInteger(armyId) && armyId > 0 ? { base: 'general', armyId } : null;
  }
  return GOVERNMENT_POSTS.includes(value) ? { base: value, armyId: null } : null;
}

function isMinisterPost(post) {
  const parsed = parseMandatePost(post);
  return Boolean(parsed) && parsed.base !== PREMIER_POST && parsed.base !== 'general';
}

function mandateOptionBase(post) {
  return parseMandatePost(post)?.base ?? null;
}

function listMandateOptions(post) {
  const base = mandateOptionBase(post);
  return MANDATE_OPTIONS.filter((option) => option.post === base);
}

function findMandateOption(optionKey) {
  return OPTION_BY_KEY.get(optionKey) ?? null;
}

function findDirectiveOption(ministry) {
  return MANDATE_OPTIONS.find((option) => option.directiveMinistry === ministry) ?? null;
}

function normalizeMandateParams(optionKey, params) {
  const option = findMandateOption(optionKey);
  return option ? option.normalizeParams(params && typeof params === 'object' ? params : {}) : {};
}

function resolveMandatePostLabel(post, armyName = null) {
  const parsed = parseMandatePost(post);
  if (parsed?.base === 'general') return armyName ? `General vojske ${armyName}` : 'General vojske';
  return resolvePostLabel(post);
}

// Premijer mijenja samo ministre kojima je to dozvoljeno, i samo dok mu je ukljucena opcija premier.tuneMinisters.
function canPremierTunePost(post, { premierTuneEnabled, premierMayTune }) {
  return isMinisterPost(post) && Boolean(premierTuneEnabled) && Boolean(premierMayTune);
}

export {
  GENERAL_POST_PREFIX,
  MANDATE_OPTIONS,
  canPremierTunePost,
  findDirectiveOption,
  findMandateOption,
  generalPost,
  isMinisterPost,
  listMandateOptions,
  normalizeMandateParams,
  parseMandatePost,
  resolveMandatePostLabel
};
