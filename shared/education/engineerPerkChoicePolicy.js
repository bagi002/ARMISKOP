// Inženjer sam bira perk na nivou 5 i 8, po koristi i sklonosti (REQ-SW-1651).
import { createRandom, hashString } from '../map/prng.js';
import { PERK_CHOICE_LEVELS, choicePerksForPlace } from './engineerPerkCatalog.js';

const PREFERENCE_MIN = 0.75;
const PREFERENCE_WIDTH = 0.5;
const NOISE_MIN = 0.9;
const NOISE_WIDTH = 0.2;

// Broj izbora koje je inženjer zaradio nivoom, a još ih nije napravio.
function resolveDuePerkChoices(engineer) {
  const earned = PERK_CHOICE_LEVELS.filter((level) => engineer.level >= level).length;
  return Math.max(0, earned - (engineer.workPerks?.length ?? 0));
}

// Lična sklonost prema perku: ista za istog inženjera kroz cijelu partiju.
function resolvePerkPreference(engineerId, perkKey) {
  return PREFERENCE_MIN + PREFERENCE_WIDTH * createRandom(hashString(`perk:${engineerId}:${perkKey}`))();
}

// benefits: { ključ perka: korist }; random: deterministički izvor poteza. Vraća ključ ili null.
function chooseEngineerPerk({ engineer, place, benefits = {}, random }) {
  const owned = new Set((engineer.workPerks ?? []).map((entry) => entry.key));
  let best = null;
  choicePerksForPlace(place).forEach((perk) => {
    if (owned.has(perk.key)) return;
    const score = Math.max(0, benefits[perk.key] ?? 0)
      * resolvePerkPreference(engineer.id, perk.key) * (NOISE_MIN + NOISE_WIDTH * random());
    if (!best || score > best.score) best = { key: perk.key, score };
  });
  return best?.key ?? null;
}

// Zapis izbora: nivo izbora (5 ili 8) i potez.
function addWorkPerk(engineer, key, turnNumber) {
  const owned = engineer.workPerks ?? [];
  return [...owned, { key, level: PERK_CHOICE_LEVELS[owned.length], turn: turnNumber }];
}

export { addWorkPerk, chooseEngineerPerk, resolveDuePerkChoices, resolvePerkPreference };
