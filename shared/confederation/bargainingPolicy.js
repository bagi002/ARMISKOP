import { LOYAL_DESIRE_MAX, SEPARATIST_DESIRE_MIN, normalizeMemberStance } from './memberStancePolicy.js';

// Pregovaracka moc clanice i spremnost KF na ustupke (REQ-SW-745, Issue #87).
// Jedna formula za AI i igraca: KF se opire ustupcima koliko moze, a popusta srazmjerno
// pritisku clanice (snaga x odlucnost x ogorcenje), dobroj volji prema lojalnoj clanici
// i prijetnji izlaskom; otpor raste sa vec datim ustupcima i klimom clanica.
const BARGAINING = Object.freeze({
  desireWeight: 0.7,
  biasWeight: 0.3,
  grievanceRelation: 40,
  pressureBase: 0.6,
  grievanceWeight: 0.4,
  goodwillRelation: 60,
  goodwillMax: 0.4,
  threatBase: 0.2,
  threatIntent: 0.5,
  threatMax: 0.35,
  resistanceBase: 0.18,
  climateResistance: 0.05,
  concededContributionFrom: 90,
  concededContributionSpan: 60,
  concededContributionMax: 0.2,
  concededArmyMax: 0.1,
  armyTier: 0.25,
  fullWillingness: 0.7
});

const CONCESSION_TIER = Object.freeze({ NONE: 'none', BUDGET: 'budget', ARMY: 'army' });

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function ratio(value, fallback = 0.5) {
  const number = Number(value);
  return Number.isFinite(number) && value !== null ? clamp(number / 100, 0, 1) : fallback;
}

// Odlucnost 0..1: zelja iznad lojalne zone (puna u separatistickoj) + teznja ka republici.
function memberAspiration(stance) {
  const value = normalizeMemberStance(stance ?? {}).stance;
  const desire = clamp((value.independenceDesire - LOYAL_DESIRE_MAX) / (SEPARATIST_DESIRE_MIN - LOYAL_DESIRE_MAX), 0, 1);
  const republic = clamp((50 - value.powerBias) / 100, 0, 1);
  return clamp(BARGAINING.desireWeight * desire + BARGAINING.biasWeight * republic, 0, 1);
}

// Vec dati ustupci (nizak doprinos, vojska) dizu otpor: KF sve teze daje svaki sljedeci korak.
function concededResistance({ currentContribution, currentRules, armyCap }) {
  const contribution = Number(currentContribution);
  const budget = Number.isFinite(contribution) && currentContribution !== null
    ? BARGAINING.concededContributionMax
      * clamp((BARGAINING.concededContributionFrom - contribution) / BARGAINING.concededContributionSpan, 0, 1)
    : 0;
  const limit = currentRules?.armyAllowed ? Number(currentRules.armyLimit) : 0;
  const cap = Number(armyCap);
  const army = currentRules?.armyAllowed && currentRules.armyLimit === null
    ? BARGAINING.concededArmyMax
    : Number.isFinite(limit) && cap > 0 ? BARGAINING.concededArmyMax * clamp(limit / cap, 0, 1) : 0;
  return budget + army;
}

function climateResistance(climate) {
  if (climate?.massConfederation) return BARGAINING.climateResistance;
  if (climate?.massRepublic) return -BARGAINING.climateResistance;
  return 0;
}

/**
 * Procjena pregovora. secessionIntent 0..1 i secessionRisk (odbijanje gura clanicu ispod praga izlaska)
 * racuna pozivalac (memberLeveragePolicy). Vraca djelove formule, spremnost i nivo ustupka.
 */
function assessBargaining({
  relation = 0,
  stance,
  strength,
  climate = null,
  secessionRisk = false,
  secessionIntent = 0,
  currentContribution = null,
  currentRules = null,
  armyCap = null,
  policyResistance = 0
} = {}) {
  const value = Number(relation) || 0;
  const capacity = ratio(strength);
  const aspiration = memberAspiration(stance);
  const grievance = clamp(-value / BARGAINING.grievanceRelation, 0, 1);
  const pressure = capacity * aspiration * (BARGAINING.pressureBase + BARGAINING.grievanceWeight * grievance);
  const goodwill = BARGAINING.goodwillMax * clamp(value / BARGAINING.goodwillRelation, 0, 1) * (1 - aspiration);
  // Prijetnja je vjerodostojna srazmjerno snazi: slabu clanicu KF ne smatra opasnom (cvrst stav).
  const threat = secessionRisk
    ? Math.min(BARGAINING.threatMax,
      capacity * (BARGAINING.threatBase + BARGAINING.threatIntent * clamp(Number(secessionIntent) || 0, 0, 1)))
    : 0;
  // Politika ustupaka KF iz scenarija (REQ-SW-849) dize ili spusta otpor.
  const resistance = Math.max(0, BARGAINING.resistanceBase + climateResistance(climate)
    + concededResistance({ currentContribution, currentRules, armyCap }) + (Number(policyResistance) || 0));
  const willingness = pressure + goodwill + threat - resistance;
  const tier = willingness <= 0
    ? CONCESSION_TIER.NONE
    : willingness >= BARGAINING.armyTier ? CONCESSION_TIER.ARMY : CONCESSION_TIER.BUDGET;
  return {
    power: Math.round(pressure * 100),
    goodwill: Math.round(goodwill * 100),
    threat: Math.round(threat * 100),
    resistance: Math.round(resistance * 100),
    willingness: Math.round(willingness * 100),
    scale: clamp(willingness / BARGAINING.fullWillingness, 0, 1),
    tier
  };
}

function describeConcessionTier(tier) {
  if (tier === CONCESSION_TIER.ARMY) return 'budzet i vojska u malom koraku';
  if (tier === CONCESSION_TIER.BUDGET) return 'samo budzet';
  return 'nista';
}

export {
  BARGAINING,
  CONCESSION_TIER,
  assessBargaining,
  describeConcessionTier,
  memberAspiration
};
