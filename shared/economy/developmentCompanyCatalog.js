// Vrste razvojnih kompanija (REQ-SW-1630, REQ-SW-1720). Nova vrsta je samo novi unos: obračun, otvaranje i prikaz čitaju
// katalog. `unlock` je null (otvorena odmah) ili { branch, level } tehnologije zemlje, `baseIncome` je osnova prihoda
// jednog inženjera, `buildCostFactor` množi cijenu otvaranja, a `perk` je posebna korist iz developmentPerkPolicy.js.
const companyType = (key, label, profession, baseIncome, { level = null, buildCostFactor = 1, perk = null } = {}) => Object.freeze({
  key, label, profession, baseIncome, buildCostFactor, perk,
  unlock: level === null ? null : Object.freeze({ branch: profession, level })
});

const DEVELOPMENT_COMPANY_TYPES = Object.freeze([
  companyType('design_bureau', 'Projektni biro', 'construction', 250),
  companyType('engineering_bureau', 'Konstrukcioni biro', 'industry', 250),
  companyType('energy_engineering', 'Energetski inženjering', 'energy', 275, { level: 2 }),
  companyType('pharma_lab', 'Farmaceutska laboratorija', 'medicine', 300, { level: 3 }),
  companyType('computing_house', 'Računarska kuća', 'computing', 325, { level: 3 }),
  companyType('military_bureau', 'Vojnotehnički biro', 'military', 250, { level: 3, perk: 'weapon_modernization' }),
  companyType('urban_institute', 'Urbanistički zavod', 'construction', 200, { level: 4, perk: 'infrastructure_care' }),
  companyType('automation_institute', 'Zavod za automatizaciju', 'industry', 225, { level: 5, perk: 'factory_automation' }),
  companyType('medical_equipment_institute', 'Zavod za medicinsku opremu', 'medicine', 225, { level: 5, perk: 'health_care' }),
  companyType('telecom_house', 'Telekomunikaciona kuća', 'computing', 300, { level: 5, perk: 'research_network' }),
  companyType('nuclear_institute', 'Institut za nuklearnu energetiku', 'energy', 350, { level: 6, buildCostFactor: 2 }),
  companyType('rocket_institute', 'Zavod za raketnu tehniku', 'military', 225, { level: 5, perk: 'weapon_design' })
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
