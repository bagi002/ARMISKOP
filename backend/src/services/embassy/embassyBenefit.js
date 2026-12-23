import { resolveDiplomatBenefit, resolveDiplomatSkill, resolveEmbassyUpgradeCost } from '../../../../shared/diplomacy/index.js';

// Bez slobodnog inzenjera korist se pokazuje za pocetnika, jer je to najmanje sto diplomata donosi.
const BEGINNER = Object.freeze({ level: 1, perkKey: null, perkXp: 0 });

const sum = (values) => Math.round(values.reduce((total, value) => total + value, 0) * 100) / 100;

// Sta ambasada donosi (REQ-SW-1391): novi diplomata u prvom potezu i dalje, a sljedeci nivo i vec poslatim diplomatama.
function resolveEmbassyBenefit({ level, currentTurn, candidates, engineers }) {
  const best = candidates.reduce((top, engineer) => (!top || resolveDiplomatSkill(engineer) > resolveDiplomatSkill(top) ? engineer : top), null);
  const engineer = best ?? BEGINNER;
  const hasUpgrade = level > 0 && resolveEmbassyUpgradeCost(level) !== null;
  const total = (embassyLevel) => sum(engineers.map((entry) => resolveDiplomatBenefit(entry, embassyLevel, currentTurn).perTurn));
  return {
    engineerName: best ? `${best.firstName} ${best.lastName}` : null,
    ...resolveDiplomatBenefit(engineer, Math.max(1, level), currentTurn),
    upgrade: hasUpgrade ? {
      level: level + 1,
      perTurn: resolveDiplomatBenefit(engineer, level + 1, currentTurn).perTurn,
      staffNow: total(level),
      staffNext: total(level + 1)
    } : null
  };
}

export { resolveEmbassyBenefit };
