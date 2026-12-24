import { RELATION_DELTAS } from '../diplomacy/relationPolicy.js';
import { CONCESSION_TIER, assessBargaining } from './bargainingPolicy.js';
import { TOKEN_CONCESSION_SHARE, buildConcessionCounter, counterChangesAnything, resolveArmyCap, resolveGrantedShare } from './concessionPolicy.js';
import { assessMemberLeverage, resolveMemberLeaveFloor, secessionIntent } from './memberLeveragePolicy.js';
import { INDEPENDENCE_STANCE, normalizeMemberStance } from './memberStancePolicy.js';
import { acceptsSmallAsk, isSmallRightsAsk } from './confederationPolicy.js';

// Isti prag kao u rightsDemandPolicy (izbjegnut kruzni import).
const UN_MEMBERSHIP_RELATION_FLOOR = 95;

// AI premijer KF (REQ-SW-668 / REQ-SW-669 / REQ-SW-671): balansira zahtjeve, daje sto manje prava,
// cilj je opstanak KF. Spremnost na ustupak racuna bargainingPolicy (REQ-SW-745) iz snage, teznje
// i odnosa clanice; velicina svakog ustupka je ogranicena po pregovoru (concessionPolicy, REQ-SW-744).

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

// Prijetnja izlaskom: odbijanje bi spustilo odnos ispod praga izlaska clanice (uz pojacanje KF).
function assessSecessionRisk({ relation, stance, strength, leaveRelation }) {
  const afterReject = relation + (Number(RELATION_DELTAS.rightsDemandRejected) || -6);
  const leverage = assessMemberLeverage({ stance, strength });
  const memberFloor = resolveMemberLeaveFloor({ stance, strength, leaveRelation });
  const leaveFloor = memberFloor === null ? null : memberFloor + leverage.leaveFloorBoost;
  return { afterReject, leaveFloor, leverage, risk: leaveFloor !== null && afterReject < leaveFloor };
}

function resolveUnFloor(climate, threshold) {
  return climate.massRepublic
    ? Math.max(threshold, UN_MEMBERSHIP_RELATION_FLOOR - 15)
    : Math.max(threshold, UN_MEMBERSHIP_RELATION_FLOOR);
}

function describeBargaining(bargaining, mode, policy) {
  const politics = policy?.label ? `, politika KF: ${policy.label}` : '';
  return `moć članice ${bargaining.power}%, spremnost KF ${bargaining.willingness}%, ${mode}${politics}`;
}

/**
 * Odluka KF o zahtjevu republike (REQ-SW-745): spremnost <= 0 -> odbijanje; inace stepenast ustupak
 * (budzet, pa vojska od praga vojske); UN samo uz odnos na pragu UN.
 */
function decideRightsDemand(input, params = {}) {
  const relation = Number(input?.relation) || 0;
  const request = input?.request ?? {};
  const threshold = Number(params?.confederationRelation ?? 50);
  const leaveRelation = Number(input?.leaveRelation ?? params?.leaveRelation ?? -20);
  const climate = assessMemberClimate(input?.memberStances);
  const stance = normalizeMemberStance({
    independenceDesire: input?.memberIndependenceDesire,
    independence: input?.memberIndependence,
    powerBias: input?.memberPowerBias
  }).stance;
  const strength = input?.memberStrength;
  // Politika ustupaka KF za tekucu godinu (REQ-SW-849); bez nje vazi dosadasnje ponasanje.
  const policy = input?.policy ?? null;
  const context = {
    currentContribution: input?.currentContribution,
    currentRules: input?.currentRules,
    confederationSoldiers: input?.confederationSoldiers,
    confederationWeapons: input?.confederationWeapons
  };
  const secession = assessSecessionRisk({ relation, stance, strength, leaveRelation });
  const bargaining = assessBargaining({
    relation,
    stance,
    strength,
    climate,
    secessionRisk: secession.risk,
    secessionIntent: secessionIntent(stance),
    currentContribution: context.currentContribution,
    currentRules: context.currentRules,
    armyCap: resolveArmyCap(context.confederationSoldiers),
    policyResistance: policy?.resistance
  });
  const why = describeBargaining(bargaining, secession.leverage.mode, policy);
  const survival = secession.risk
    ? `opstanak KF: odnos bi pao na ${Math.round(secession.afterReject)} (prag nezavisnosti ${secession.leaveFloor}); `
    : '';
  const asksRights = Boolean(request?.rules?.unAllowed) || Boolean(request?.rules?.armyAllowed);
  // Mali zahtjev (REQ-SW-851): KF daje minimalan korak i bez pozitivne spremnosti, do tolerancije politike.
  const smallStep = bargaining.tier === CONCESSION_TIER.NONE && isSmallRightsAsk(request, context)
    && acceptsSmallAsk(policy, bargaining.willingness);
  const tier = smallStep ? CONCESSION_TIER.BUDGET : bargaining.tier;

  if (tier === CONCESSION_TIER.NONE) {
    return { accept: false, reason: `${asksRights ? 'prava republike: ' : ''}${survival}KF ne popušta (${why})`, bargaining };
  }
  const unGranted = Boolean(request?.rules?.unAllowed) && relation >= resolveUnFloor(climate, threshold);
  const counter = buildConcessionCounter(request, {
    ...context,
    scale: bargaining.scale,
    willingness: Math.max(0, bargaining.willingness),
    allowArmy: tier === CONCESSION_TIER.ARMY,
    contributionStepMin: policy?.contributionStepMin,
    universityMax: policy?.universityMax
  });
  if (unGranted && counter.rules) counter.rules.unAllowed = true;
  if (!unGranted && !counterChangesAnything(counter, context)) {
    return { accept: false, reason: `${asksRights ? 'prava republike: ' : ''}${survival}KF nema šta da ustupi (${why})`, bargaining };
  }
  // Ustupak manji od polovine trazenog se racuna kao odbijanje, ne kao prihvatanje (REQ-SW-833).
  const grantedShare = unGranted ? null : resolveGrantedShare(request, counter, context);
  if (grantedShare !== null && grantedShare < TOKEN_CONCESSION_SHARE) {
    return {
      accept: false,
      reason: `${asksRights ? 'prava republike: ' : ''}${survival}KF nudi samo ${Math.round(grantedShare * 100)}% traženog (manje od pola), što je odbijanje (${why})`,
      bargaining
    };
  }
  const partial = tier === CONCESSION_TIER.BUDGET && asksRights && !unGranted ? 'djelimično, samo budžet; ' : '';
  return {
    accept: true,
    reason: `${survival}${partial}${smallStep ? 'mali korak' : 'postepen ustupak'} (${why})`,
    counter,
    bargaining
  };
}

export { assessMemberClimate, decideRightsDemand };
