import { FACTORY_XP_DECAY_RATE, resolveFactoryLevelThreshold } from '../../economy/factoryPolicy.js';
import { resolveCityIncome } from '../../economy/employmentPolicy.js';
import { ENGINEER_SKILLS, resolveSkillEffect } from '../../education/engineerSkillPolicy.js';
import {
  UNIVERSITY_XP_DECAY_RATE, UNIVERSITY_XP_POINT_COST, resolveExpectedGraduates, resolveUniversityBuildCost, resolveUniversityUpkeep
} from '../../education/universityPolicy.js';
import { SURPLUS_UNIVERSITY_POPULATION } from '../educationMinisterSurplus.js';
import { buildOffer } from './offerCurve.js';

// Ponuda ministra obrazovanja (REQ-SW-1523): koliko još inženjera vrijedi fabrikama koje država ima, minus trajno
// održavanje univerziteta. Učinak inženjera u fabrici se zasiti, pa svaki sljedeći vrijedi manje.
const CAREER_TURNS = 40;
const AVERAGE_ENGINEER_LEVEL = 6;
const SLOTS_PER_SKILL = 8;
const LEVEL_STEPS = 5;

// Koliko po potezu vrijedi puna vještina u fabrici; razvoj i održavanje štede XP koji fabrika svakako mora da kupi.
function skillBases(city, factory, profit, laborTight) {
  const wear = (factory.xp ?? 0) * FACTORY_XP_DECAY_RATE * (factory.xpPointCost ?? 0);
  return { productivity: profit, rationalization: laborTight ? profit : profit * 0.1, development: wear, maintenance: wear };
}

// Mjesta za nove inženjere po vještini, od najvrednijeg: inženjer ide u fabriku kojoj najviše koristi.
function engineerSlots(cities, laborTight) {
  const slots = Object.fromEntries(ENGINEER_SKILLS.map((skill) => [skill.key, []]));
  cities.filter((city) => !city.isOccupied).forEach((city) => {
    const profits = resolveCityIncome(city.population, city.factories).profitByFactory ?? [];
    city.factories.forEach((factory, index) => {
      const bases = skillBases(city, factory, profits[index] ?? 0, laborTight);
      ENGINEER_SKILLS.forEach(({ key }) => {
        const held = factory.engineerEffects?.levelSums?.[key] ?? 0;
        for (let slot = 0; slot < SLOTS_PER_SKILL; slot += 1) {
          const from = held + slot * AVERAGE_ENGINEER_LEVEL;
          slots[key].push(bases[key] * (resolveSkillEffect(key, from + AVERAGE_ENGINEER_LEVEL) - resolveSkillEffect(key, from)));
        }
      });
    });
  });
  return ENGINEER_SKILLS.map(({ key }) => slots[key].sort((left, right) => right - left));
}

// EUR po potezu koje donosi zadati broj dodatnih inženjera, jednako raspoređenih po vještinama.
function engineersWorth(slots, engineers) {
  const perSkill = engineers / slots.length;
  return slots.reduce((sum, list) => {
    const whole = Math.floor(perSkill);
    const part = (list[whole] ?? 0) * (perSkill - whole);
    return sum + part + list.slice(0, whole).reduce((total, value) => total + value, 0);
  }, 0);
}

function universityProjects(cities, cycleTurns) {
  const universities = cities.filter((city) => !city.isOccupied).flatMap((city) => city.universities ?? []);
  const keep = universities.filter((uni) => uni.level > 1).map((uni) => {
    const lost = uni.xp * (1 - (1 - UNIVERSITY_XP_DECAY_RATE) ** cycleTurns);
    const step = resolveFactoryLevelThreshold(uni.level) - resolveFactoryLevelThreshold(uni.level - 1);
    const graduates = resolveExpectedGraduates(uni.level) - resolveExpectedGraduates(uni.level - 1);
    return { cost: lost * UNIVERSITY_XP_POINT_COST, graduates: (graduates * lost) / step, upkeep: 0, what: 'čuvanje nivoa univerziteta' };
  });
  const raise = universities.flatMap((uni) => Array.from({ length: LEVEL_STEPS }, (_, index) => uni.level + index).map((level) => ({
    cost: (resolveFactoryLevelThreshold(level + 1) - Math.max(uni.xp, resolveFactoryLevelThreshold(level))) * UNIVERSITY_XP_POINT_COST,
    graduates: resolveExpectedGraduates(level + 1) - resolveExpectedGraduates(level),
    upkeep: resolveUniversityUpkeep(level + 1) - resolveUniversityUpkeep(level), what: 'viši nivo univerziteta'
  })));
  const build = cities.filter((city) => !city.isOccupied && !(city.universities ?? []).length && city.population >= SURPLUS_UNIVERSITY_POPULATION)
    .map(() => ({ cost: resolveUniversityBuildCost(0), graduates: resolveExpectedGraduates(1), upkeep: resolveUniversityUpkeep(1), what: 'novi univerzitet' }));
  return [...keep, ...raise, ...build].filter((project) => project.cost > 0)
    .sort((left, right) => right.graduates / right.cost - left.graduates / left.cost);
}

function planEducationOffer({ cities = [], laborTight = false, discount, cycleTurns, budget }) {
  const slots = engineerSlots(cities, laborTight);
  // Inženjeri se skupljaju tokom karijere, a univerzitet bez ulaganja polako pada.
  const ramp = (1 - Math.exp(-discount * CAREER_TURNS)) / (discount * CAREER_TURNS);
  const years = 1 / (discount + UNIVERSITY_XP_DECAY_RATE);
  const steps = [];
  let graduates = 0;
  let total = 0;
  for (const project of universityProjects(cities, cycleTurns)) {
    const before = engineersWorth(slots, graduates * CAREER_TURNS);
    graduates += project.graduates;
    const gain = (engineersWorth(slots, graduates * CAREER_TURNS) - before) * ramp - project.upkeep;
    steps.push({ cost: project.cost, value: Math.max(0, gain * years), gain: project.upkeep > 0 ? project.graduates : 0, what: project.what });
    total += project.cost;
    if (total > budget) break;
  }
  return buildOffer(steps);
}

export { engineerSlots, engineersWorth, planEducationOffer };
