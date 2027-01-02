// Vrste razvojnih kompanija (REQ-SW-1630). Nova vrsta je samo novi unos: obračun, otvaranje i prikaz čitaju katalog,
// pa #1186 dodaje vrste bez izmjene pravila. `unlock` je null (otvorena odmah) ili { branch, level } tehnologije zemlje,
// `baseIncome` je osnova prihoda jednog inženjera, a `buildCostFactor` množi cijenu otvaranja.
const DEVELOPMENT_COMPANY_TYPES = Object.freeze([
  Object.freeze({
    key: 'design_bureau', label: 'Projektni biro', profession: 'construction', baseIncome: 250, buildCostFactor: 1, unlock: null
  }),
  Object.freeze({
    key: 'engineering_bureau', label: 'Konstrukcioni biro', profession: 'industry', baseIncome: 250, buildCostFactor: 1, unlock: null
  })
]);

const TYPE_BY_KEY = new Map(DEVELOPMENT_COMPANY_TYPES.map((type) => [type.key, type]));

function findDevelopmentCompanyType(key) {
  return TYPE_BY_KEY.get(key) ?? null;
}

// techLevels: { [grana]: nivo } zemlje koja otvara kompaniju.
function isDevelopmentCompanyTypeUnlocked(type, techLevels = {}) {
  return !type.unlock || (Number(techLevels[type.unlock.branch]) || 0) >= type.unlock.level;
}

export { DEVELOPMENT_COMPANY_TYPES, findDevelopmentCompanyType, isDevelopmentCompanyTypeUnlocked };
