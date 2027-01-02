import { FACTORY_XP_DECAY_RATE, resolveFactoryLevelThreshold } from '../../economy/factoryPolicy.js';
import { resolveCityIncome } from '../../economy/employmentPolicy.js';
import { ENGINEER_SKILLS, resolveSkillEffect } from '../../education/engineerSkillPolicy.js';
import {
  UNIVERSITY_XP_DECAY_RATE, UNIVERSITY_XP_POINT_COST, resolveExpectedGraduates, resolveUniversityBuildCost, resolveUniversityUpkeep
} from '../../education/universityPolicy.js';
import { SURPLUS_UNIVERSITY_POPULATION } from '../educationMinisterSurplus.js';
import { SCIENCE_CENTER_XP_DECAY_RATE, SCIENCE_EQUIPMENT_PER_RESEARCHER } from '../../science/scienceCenterPolicy.js';
import { listScienceProjects } from '../scienceMinisterPolicy.js';
import { buildOffer } from './offerCurve.js';

// Ponuda ministra obrazovanja (REQ-SW-1523): koliko još inženjera vrijedi fabrikama koje država ima, minus trajno
// održavanje univerziteta. Učinak inženjera u fabrici se zasiti, pa svaki sljedeći vrijedi manje.
const CAREER_TURNS = 40;
const AVERAGE_ENGINEER_LEVEL = 6;
// Koliko inženjera fabrika prima; ograničenje po nivou fabrike uvodi #1181.
const FACTORY_ENGINEER_SLOTS = 32;
const LEVEL_STEPS = 5;

// Koliko po potezu vrijedi puna vještina u fabrici; razvoj i održavanje štede XP koji fabrika svakako mora da kupi.
function skillBases(city, factory, profit, laborTight) {
  const wear = (factory.xp ?? 0) * FACTORY_XP_DECAY_RATE * (factory.energyDecayFactor ?? 1) * (factory.xpPointCost ?? 0);
  return { productivity: profit, rationalization: laborTight ? profit : profit * 0.1, development: wear, maintenance: wear };
}

// Koliko po potezu stvarno donosi prosječan zaposleni inženjer: ono što bi država izgubila da pređe u centar.
// Doprinos zadnjih ljudi u punoj fabrici je mnogo manji od prvog u praznoj, pa se ne mjeri najboljim slobodnim mjestom.
function averageEngineerValue(cities, laborTight = false) {
  let value = 0;
  let engineers = 0;
  cities.filter((city) => !city.isOccupied).forEach((city) => {
    const profits = resolveCityIncome(city.population, city.factories).profitByFactory ?? [];
    city.factories.forEach((factory, index) => {
      const bases = skillBases(city, factory, profits[index] ?? 0, laborTight);
      ENGINEER_SKILLS.forEach(({ key }) => {
        const held = factory.engineerEffects?.levelSums?.[key] ?? 0;
        if (held <= 0) return;
        const count = held / AVERAGE_ENGINEER_LEVEL;
        const last = Math.min(held, AVERAGE_ENGINEER_LEVEL);
        value += count * bases[key] * (resolveSkillEffect(key, held) - resolveSkillEffect(key, held - last)) * (AVERAGE_ENGINEER_LEVEL / last);
        engineers += count;
      });
    });
  });
  return engineers > 0 ? value / engineers : 0;
}

// Slobodna mjesta za nove inženjere po vještini, od najvrednijeg: fabrike primaju koliko im je ostalo, a centri
// svoja prazna mjesta. Prva već čekaju inženjeri bez posla (REQ-SW-1623).
function engineerSlots(cities, laborTight) {
  const slots = Object.fromEntries(ENGINEER_SKILLS.map((skill) => [skill.key, []]));
  cities.filter((city) => !city.isOccupied).forEach((city) => {
    const profits = resolveCityIncome(city.population, city.factories).profitByFactory ?? [];
    city.factories.forEach((factory, index) => {
      const bases = skillBases(city, factory, profits[index] ?? 0, laborTight);
      const free = Math.max(0, FACTORY_ENGINEER_SLOTS - (factory.engineerCount ?? 0)) / ENGINEER_SKILLS.length;
      ENGINEER_SKILLS.forEach(({ key }) => {
        const held = factory.engineerEffects?.levelSums?.[key] ?? 0;
        for (let slot = 0; slot < Math.ceil(free); slot += 1) {
          const from = held + slot * AVERAGE_ENGINEER_LEVEL;
          slots[key].push(bases[key] * (resolveSkillEffect(key, from + AVERAGE_ENGINEER_LEVEL) - resolveSkillEffect(key, from)));
        }
      });
    });
  });
  const centerValue = (science) => Math.max(0, (science?.wage ?? 0) - SCIENCE_EQUIPMENT_PER_RESEARCHER);
  cities.filter((city) => !city.isOccupied).forEach((city) => {
    const places = (city.centers ?? []).reduce((sum, center) => sum + Math.max(0, center.places - center.researchers), 0);
    for (let place = 0; place < places; place += 1) slots[ENGINEER_SKILLS[place % ENGINEER_SKILLS.length].key].push(centerValue(city.science));
  });
  const waiting = [...new Map(cities.map((city) => [city.stateId, city.science?.waiting ?? 0])).values()]
    .reduce((sum, value) => sum + value, 0);
  const taken = Math.ceil(waiting / ENGINEER_SKILLS.length);
  return ENGINEER_SKILLS.map(({ key }) => slots[key].sort((left, right) => right - left).slice(taken));
}

// Centri u ponudi: vrijednost po potezu kroz vrijeme, umanjeno dok se mjesta popune.
function scienceSteps(cities, discount) {
  const years = 1 / (discount + SCIENCE_CENTER_XP_DECAY_RATE);
  return listScienceProjects(cities).map((project) => ({
    cost: project.cost, value: project.value * years, gain: 0,
    what: project.type === 'keep' ? 'čuvanje naučnog centra' : project.type === 'build' ? 'novi naučni centar' : 'viši nivo naučnog centra'
  }));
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
  // Koraci univerziteta zavise jedan od drugog i zadržavaju redoslijed; centri se ubacuju po vrijednosti po EUR.
  const centers = scienceSteps(cities, discount);
  const merged = [];
  let next = 0;
  centers.forEach((center) => {
    while (next < steps.length && steps[next].value / steps[next].cost >= center.value / center.cost) merged.push(steps[next++]);
    merged.push(center);
  });
  return buildOffer([...merged, ...steps.slice(next)]);
}

export { averageEngineerValue, engineerSlots, engineersWorth, planEducationOffer };
