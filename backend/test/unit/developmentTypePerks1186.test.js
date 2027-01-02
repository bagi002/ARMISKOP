import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEVELOPMENT_COMPANY_TYPES, DEVELOPMENT_PERKS, combineDevelopmentSaving, decayInfrastructure, isDevelopmentCompanyTypeUnlocked,
  pickDefaultDevelopmentCompanyName, resolveCityIncome, resolveDevelopmentCompanyBuildCost, resolveDevelopmentCompanyIncome,
  resolveDevelopmentPerkShare, resolveFactoryJobs, withFactoryAutomation, withResearchNetwork
} from '../../../shared/economy/index.js';
import { planDevelopmentSteps } from '../../../shared/government/developmentMinisterPolicy.js';
import { resolveKeepPoints } from '../../../shared/government/infrastructureCeilingPolicy.js';

const company = (typeKey, level = 1, count = 1, profession = 'industry') => ({
  typeKey, level, engineers: Array.from({ length: count }, () => ({ level: 3, profession }))
});

test('dvanaest vrsta: struka, grana, nivo, osnova i cijena po tabeli', () => {
  const rows = Object.fromEntries(DEVELOPMENT_COMPANY_TYPES.map((type) => [
    type.key, [type.profession, type.unlock?.level ?? 0, type.baseIncome]
  ]));
  assert.equal(DEVELOPMENT_COMPANY_TYPES.length, 12);
  assert.deepEqual(rows, {
    design_bureau: ['construction', 0, 250], engineering_bureau: ['industry', 0, 250], energy_engineering: ['energy', 2, 275],
    pharma_lab: ['medicine', 3, 300], computing_house: ['computing', 3, 325], military_bureau: ['military', 3, 250],
    urban_institute: ['construction', 4, 200], automation_institute: ['industry', 5, 225],
    medical_equipment_institute: ['medicine', 5, 225], telecom_house: ['computing', 5, 300],
    nuclear_institute: ['energy', 6, 350], rocket_institute: ['military', 5, 225]
  });
  assert.ok(DEVELOPMENT_COMPANY_TYPES.every((type) => !type.unlock || type.unlock.branch === type.profession));
  assert.equal(resolveDevelopmentCompanyBuildCost('nuclear_institute', 0), 200000);
  const nuclear = DEVELOPMENT_COMPANY_TYPES.find((type) => type.key === 'nuclear_institute');
  assert.equal(isDevelopmentCompanyTypeUnlocked(nuclear, { energy: 5 }), false);
  assert.equal(isDevelopmentCompanyTypeUnlocked(nuclear, { energy: 6 }), true);
});

test('korist raste sa nivoom, traži inženjere i ima gornju granicu bez obzira na broj kompanija', () => {
  const share = (companies) => resolveDevelopmentPerkShare('health_care', companies);
  assert.equal(share([company('medical_equipment_institute', 1, 0)]), 0);
  assert.equal(share([company('medical_equipment_institute', 2)]), 0.04);
  assert.equal(share(Array.from({ length: 6 }, () => company('medical_equipment_institute', 9))), DEVELOPMENT_PERKS.health_care.cap);
});

test('zajedno sa granom nauke: korist ne prelazi donju granicu i ne kvari granu', () => {
  assert.equal(combineDevelopmentSaving('health_care', 1, 0.1), 0.9);
  assert.equal(combineDevelopmentSaving('health_care', 0.8, 0.1), 0.75);
  assert.equal(combineDevelopmentSaving('health_care', 0.6, 0.1), 0.6);
  assert.equal(combineDevelopmentSaving('weapon_modernization', 0.75, 0.1), 0.7);
});

test('automatizacija: manje radnika za isti profit; urbanistički zavod usporava pad infrastrukture', () => {
  const factories = [{ level: 2 }];
  const automated = withFactoryAutomation(factories, [company('automation_institute', 5)]);
  assert.equal(resolveFactoryJobs(automated[0]), Math.round(2250 * 0.9));
  assert.ok(Math.abs(resolveCityIncome(9000, automated).factoryIncome - resolveCityIncome(9000, factories).factoryIncome) < 1);
  assert.equal(decayInfrastructure(100), 98);
  assert.equal(decayInfrastructure(100, 0.5), 99);
  assert.ok(resolveKeepPoints(100, 0.5) < resolveKeepPoints(100));
});

test('telekomunikacije dižu prihod ostalih kompanija grada, ne svoj', () => {
  const [bureau, telecom] = withResearchNetwork([company('design_bureau'), company('telecom_house', 3)]);
  assert.equal(bureau.networkShare, 0.06);
  assert.equal(telecom.networkShare, 0);
  assert.ok(Math.abs(resolveDevelopmentCompanyIncome(bureau) / resolveDevelopmentCompanyIncome(company('design_bureau')) - 1.06) < 1e-9);
});

test('ime odgovara vrsti i državi i ne ponavlja se', () => {
  const first = pickDefaultDevelopmentCompanyName('computing_house', 0, [], 'Jugoslavija');
  assert.equal(first, 'Računarska kuća Triglav');
  assert.equal(pickDefaultDevelopmentCompanyName('computing_house', 0, [first], 'Jugoslavija'), 'Računarska kuća Vardar');
  assert.equal(pickDefaultDevelopmentCompanyName('computing_house', 0, [], 'Nepoznata'), 'Računarska kuća Iskra');
});

test('ministar bira vrstu po strukama koje čekaju posao i po potrebama grada', () => {
  const engineers = (profession) => Array.from({ length: 5 }, () => ({ level: 5, profession }));
  const city = {
    id: 1, hasUniversity: true, computing: 1, population: 2000, infrastructure: 0, factories: [{ level: 4 }],
    developmentCompanies: [], techLevels: { computing: 5, industry: 5, medicine: 5 }
  };
  const first = (pool, patch = {}) => planDevelopmentSteps([{ ...city, ...patch }], pool, { maxSteps: 1 })[0]?.typeKey;
  assert.equal(first(engineers('computing')), 'computing_house');
  assert.equal(first(engineers('medicine')), 'pharma_lab');
  // Velikim fabrikama fali radnika, pa automatizacija vrijedi više od konstrukcionog biroa; uz nezaposlene ne.
  const factories = Array.from({ length: 10 }, () => ({ level: 10 }));
  assert.equal(first(engineers('industry'), { factories, population: 300000 }), 'automation_institute');
  assert.equal(first(engineers('industry'), { factories, population: 900000 }), 'engineering_bureau');
});
