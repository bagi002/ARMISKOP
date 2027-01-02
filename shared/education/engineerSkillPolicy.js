import { resolveFactorySkillLevel } from './engineerPerkEffects.js';

// Vestine inzenjera. Efekat vestine u fabrici je Max x (1 - e^(-S / K)), gde je S zbir nivoa
// inzenjera te vestine u fabrici: bez ogranicenja broja i nivoa, svaki novi doprinos je sve manji.
const ENGINEER_SKILLS = Object.freeze([
  Object.freeze({ key: 'rationalization', label: 'Racionalizacija', effect: 'manje radnika za isti profit', max: 0.4, k: 30 }),
  Object.freeze({ key: 'productivity', label: 'Produktivnost', effect: 'veći profit fabrike', max: 0.6, k: 30 }),
  Object.freeze({ key: 'development', label: 'Razvoj', effect: 'jeftiniji XP poen pri ulaganju', max: 0.5, k: 30 }),
  Object.freeze({ key: 'maintenance', label: 'Održavanje', effect: 'sporiji pad XP-a fabrike', max: 0.8, k: 20 })
]);

const ENGINEER_SKILL_KEYS = Object.freeze(ENGINEER_SKILLS.map((skill) => skill.key));
const SKILL_BY_KEY = new Map(ENGINEER_SKILLS.map((skill) => [skill.key, skill]));

function isEngineerSkill(key) {
  return SKILL_BY_KEY.has(key);
}

function resolveSkillEffect(skillKey, levelSum) {
  const skill = SKILL_BY_KEY.get(skillKey);
  const sum = Math.max(0, Number(levelSum) || 0);
  if (!skill || sum === 0) return 0;
  return skill.max * (1 - Math.exp(-sum / skill.k));
}

function emptySkillTotals() {
  return Object.fromEntries(ENGINEER_SKILL_KEYS.map((key) => [key, 0]));
}

// engineers: [{ skill, level, workPerks? }]; vraca udele 0..max po vestini i zbir nivoa po vestini.
function resolveFactoryEngineerEffects(engineers = []) {
  const levelSums = emptySkillTotals();
  engineers.forEach((engineer) => {
    if (isEngineerSkill(engineer.skill)) levelSums[engineer.skill] += resolveFactorySkillLevel(engineer);
  });
  const effects = Object.fromEntries(ENGINEER_SKILL_KEYS.map((key) => [key, resolveSkillEffect(key, levelSums[key])]));
  return { ...effects, levelSums, engineerCount: engineers.length };
}

// Koliko bi jos jedan inzenjer date vestine i nivoa dodao efektu u fabrici.
function resolveMarginalSkillEffect(skillKey, currentLevelSum, engineerLevel) {
  return resolveSkillEffect(skillKey, currentLevelSum + engineerLevel) - resolveSkillEffect(skillKey, currentLevelSum);
}

export {
  ENGINEER_SKILLS,
  ENGINEER_SKILL_KEYS,
  emptySkillTotals,
  isEngineerSkill,
  resolveFactoryEngineerEffects,
  resolveMarginalSkillEffect,
  resolveSkillEffect
};
