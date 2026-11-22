import {
  PERK_XP_GAIN,
  PREMIER_POST,
  bonusFactor,
  bonusValue,
  capPerkXp,
  findPerk,
  resolvePerkLevel
} from '../../../../shared/government/index.js';
import { appendCareerEntry } from '../../../../shared/education/index.js';
import { bonusesOf, loadSimulationGovernmentBonuses } from '../../repositories/simulationGovernmentBonusRepository.js';
import {
  deleteGovernmentPostsByEngineers,
  deleteMismatchedGovernmentPosts,
  listSimulationGovernmentPosts
} from '../../repositories/simulationGovernmentRepository.js';

// Vlada u potezu obrazovanja (REQ-SW-308): ministar koji vise ne radi u drzavi gubi funkciju,
// a bonusi se racunaju pre promena poteza.
async function prepareGovernmentTurn(simulationId) {
  await deleteMismatchedGovernmentPosts(simulationId);
  const posts = await listSimulationGovernmentPosts(simulationId);
  return {
    postByEngineerId: new Map(posts.map((entry) => [entry.engineer.id, entry.post])),
    bonusMap: await loadSimulationGovernmentBonuses(simulationId)
  };
}

async function vacateRetiringPosts(retiring, postByEngineerId) {
  const ids = retiring.map((engineer) => engineer.id).filter((id) => postByEngineerId.has(id));
  await deleteGovernmentPostsByEngineers(ids);
  ids.forEach((id) => postByEngineerId.delete(id));
}

function buildEmigrationFactors(bonusMap) {
  const factors = new Map();
  bonusMap.forEach((bonuses, stateId) => factors.set(stateId, bonusFactor(bonuses, 'engineerEmigration')));
  return factors;
}

// Akademik: pocetni nivo diplomca x (1 + bonus), razlomak se zaokruzuje slucajno (bez bonusa nema dodatnog izvlacenja).
function boostStartLevel(level, bonusMap, stateId, random) {
  const bonus = bonusValue(bonusesOf(bonusMap, stateId), 'engineerStartLevel');
  if (bonus <= 0) return level;
  const raw = level * (1 + bonus);
  const whole = Math.floor(raw);
  return whole + (random() < raw - whole ? 1 : 0);
}

function resolvePerkXpGain(engineer, post) {
  if (post === PREMIER_POST) return PERK_XP_GAIN.premier;
  if (post) return findPerk(engineer.perkKey)?.ministry === post ? PERK_XP_GAIN.matchingMinistry : PERK_XP_GAIN.otherMinistry;
  return engineer.factoryId === null ? PERK_XP_GAIN.idle : PERK_XP_GAIN.factory;
}

// Perk napreduje: +10 ministar sa perkom svog ministarstva, +8 premijer, +4 ostali ministri, +1 u fabrici.
// Diplomata uci kao clan ministarstva spoljnih poslova (REQ-SW-653).
function applyPerkExperience(engineers, postByEngineerId, turnNumber, diplomatIds = new Set()) {
  engineers.forEach((engineer) => {
    const gain = resolvePerkXpGain(engineer, postByEngineerId.get(engineer.id) ?? (diplomatIds.has(engineer.id) ? 'foreign' : null));
    if (gain <= 0) return;
    const before = resolvePerkLevel(engineer.perkXp);
    engineer.perkXp = capPerkXp((engineer.perkXp ?? 0) + gain);
    const after = resolvePerkLevel(engineer.perkXp);
    if (after > before) {
      const label = findPerk(engineer.perkKey)?.label ?? 'perk';
      engineer.career = appendCareerEntry(engineer.career, { turn: turnNumber, type: 'perk', text: `Perk ${label} napredovao na nivo ${after}` });
    }
  });
}

export { applyPerkExperience, boostStartLevel, buildEmigrationFactors, prepareGovernmentTurn, vacateRetiringPosts };
