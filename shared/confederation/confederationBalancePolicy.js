import { RELATION_DELTAS } from '../diplomacy/relationPolicy.js';
import { assessMemberLeverage, resolveMemberLeaveFloor } from './memberLeveragePolicy.js';
import { INDEPENDENCE_STANCE, normalizeMemberStance } from './memberStancePolicy.js';

// Isti prag kao u rightsDemandPolicy (izbjegnut kruzni import).
const UN_MEMBERSHIP_RELATION_FLOOR = 95;

// AI premijer KF (REQ-SW-668 / REQ-SW-669 / REQ-SW-671): balansira zahtjeve, daje sto manje prava,
// cilj je opstanak KF. Bias + zelja za nezavisnoscu + snaga clanice pomjeraju pragove (memberLeveragePolicy).

function assessMemberClimate(stances = []) {
  const list = (stances ?? []).map((entry) => normalizeMemberStance(entry).stance);
  const total = list.length || 1;
  const avgBias = list.reduce((sum, entry) => sum + Number(entry.powerBias || 0), 0) / total;
  const republicCount = list.filter((entry) => entry.powerBias < 0).length;
  const confederationCount = list.filter((entry) => entry.powerBias > 0).length;
  const separatistCount = list.filter((entry) => entry.independence === INDEPENDENCE_STANCE.SEPARATIST).length;
  return {
    total: list.length,
    avgBias,
    republicShare: republicCount / total,
    confederationShare: confederationCount / total,
    separatistShare: separatistCount / total,
    massRepublic: avgBias <= -15 || republicCount / total >= 0.66,
    massConfederation: avgBias >= 15 || confederationCount / total >= 0.66
  };
}

function clampPercent(value) {
  return Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
}

function buildMinimalRightsCounter(request, currentContribution) {
  const extras = {};
  if (request?.contributionPercent != null && currentContribution != null) {
    const asked = Number(request.contributionPercent);
    const current = Number(currentContribution);
    if (asked < current) {
      extras.contributionPercent = clampPercent(Math.round((asked + current) / 2));
    }
  }
  if (request?.rules) {
    const rules = { ...request.rules, unAllowed: false };
    if (rules.armyLimit === null && request.rules.armyLimit === null) {
      rules.armyLimit = 5000;
    }
    extras.rules = rules;
  }
  return extras;
}

function asksArmyExpansion(request) {
  const rules = request?.rules;
  if (!rules) return false;
  if (rules.armyAllowed === true) return true;
  if (rules.armyLimit === null) return true;
  return false;
}

/**
 * Odluka KF o zahtjevu republike.
 */
function decideRightsDemand(input, params = {}) {
  const relation = Number(input?.relation) || 0;
  const request = input?.request ?? {};
  const threshold = Number(params?.confederationRelation ?? 50);
  const leaveRelation = Number(input?.leaveRelation ?? params?.leaveRelation ?? -20);
  const climate = assessMemberClimate(input?.memberStances);
  const memberStance = normalizeMemberStance({
    independenceDesire: input?.memberIndependenceDesire,
    independence: input?.memberIndependence,
    powerBias: input?.memberPowerBias
  }).stance;
  const asksUn = Boolean(request?.rules?.unAllowed);
  const armyAsk = asksArmyExpansion(request);
  const rejectDelta = Number(RELATION_DELTAS.rightsDemandRejected) || -6;
  const afterReject = relation + rejectDelta;

  const leverage = assessMemberLeverage({ stance: memberStance, strength: input?.memberStrength });
  const memberFloor = resolveMemberLeaveFloor({ stance: memberStance, strength: input?.memberStrength, leaveRelation });
  const leaveFloor = memberFloor === null ? null : memberFloor + leverage.leaveFloorBoost;
  const secessionRisk = leaveFloor !== null && afterReject < leaveFloor;
  if (secessionRisk) {
    const counter = buildMinimalRightsCounter(request, input?.currentContribution);
    return {
      accept: true,
      reason: `opstanak KF: odnos bi pao na ${Math.round(afterReject)} (prag nezavisnosti ${leaveFloor})`,
      counter
    };
  }

  if (asksUn) {
    const unFloor = climate.massRepublic
      ? Math.max(threshold, UN_MEMBERSHIP_RELATION_FLOOR - 15)
      : Math.max(threshold, UN_MEMBERSHIP_RELATION_FLOOR);
    if (relation < unFloor) {
      return {
        accept: false,
        reason: `clanstvo UN za republiku: odnos ${Math.round(relation)} < ${unFloor}`
      };
    }
  }

  const shift = leverage.rightsThresholdShift;
  const leverageNote = shift ? ` (${leverage.mode}, prag ${shift > 0 ? '+' : ''}${shift})` : '';
  let rightsThreshold = threshold;
  if (armyAsk || asksUn) {
    if (climate.massConfederation) rightsThreshold = threshold + 15;
    else if (climate.massRepublic) rightsThreshold = Math.max(20, threshold - 15);
    else rightsThreshold = threshold + 5;
  }
  rightsThreshold += shift;
  const budgetThreshold = threshold + Math.round(shift / 2);

  if ((armyAsk || asksUn) && relation < rightsThreshold) {
    return {
      accept: false,
      reason: `prava republike: odnos ${Math.round(relation)} < ${rightsThreshold}${leverageNote}`
    };
  }

  if (!(armyAsk || asksUn) && relation < budgetThreshold) {
    return {
      accept: false,
      reason: `odnos ${Math.round(relation)} < ${budgetThreshold}${leverageNote}`
    };
  }

  const counter = buildMinimalRightsCounter(request, input?.currentContribution);
  const hasCounter = counter.contributionPercent !== undefined || counter.rules;
  return {
    accept: true,
    reason: climate.massRepublic
      ? `odnos ${Math.round(relation)}, klima jacih republika${leverageNote}`
      : `odnos ${Math.round(relation)}, KF cuva sto manje ustupaka${leverageNote}`,
    counter: hasCounter ? counter : undefined
  };
}

export { assessMemberClimate, buildMinimalRightsCounter, decideRightsDemand };
