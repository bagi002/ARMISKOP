import { DEFENSIVE_UN_WAR_MANDATE_MISSION_MODE, describeWarMandateMissionMode, normalizeWarMandateMissionMode } from './warMandateMissionPolicy.js';

// Kada UN smije stati na stranu rata (REQ-SW-782). war (kontekst rata):
// { warId, sides?, parentSide: 'A'|'B'|null, violations: { A: [{ stateId, text }], B: [...] } }.
// parentSide: strana drzave od koje se druga strana otcijepila; violations: teske povrede drzava te strane.
function oppositeWarSide(side) {
  return side === 'A' ? 'B' : 'A';
}

function isDefensiveMission(missionMode) {
  return normalizeWarMandateMissionMode(missionMode) === DEFENSIVE_UN_WAR_MANDATE_MISSION_MODE;
}

// Teske povrede protivnika strane koju bi UN podrzao.
function listOpposingViolations(war, side) {
  return war?.violations?.[oppositeWarSide(side)] ?? [];
}

function canSupportSide(war, side) {
  return !war?.parentSide || war.parentSide !== side;
}

function canGrantOffensiveMandate(war, side) {
  return !war?.isUprising && canSupportSide(war, side) && listOpposingViolations(war, side).length > 0;
}

// Vraca { allowed, code, reason }; odbrambena misija je uvijek dozvoljena osim na strani maticne drzave.
function evaluateWarMandate(war, { side, missionMode }) {
  if (!canSupportSide(war, side)) {
    return {
      allowed: false,
      code: 'un_mandate_parent_side',
      reason: 'U ratu za nezavisnost UN ne staje na stranu države od koje se druga strana otcijepila'
    };
  }
  if (war?.isUprising && !isDefensiveMission(missionMode)) {
    return {
      allowed: false,
      code: 'un_mandate_uprising_defense_only',
      reason: 'U ustanku UN može samo braniti civile i postojeća područja zaštite'
    };
  }
  if (!isDefensiveMission(missionMode) && !canGrantOffensiveMandate(war, side)) {
    return {
      allowed: false,
      code: 'un_mandate_violation_required',
      reason: `Misija "${describeWarMandateMissionMode(missionMode)}" traži tešku povredu protivnika (prekršen pakt ili savez ovim ratom, ili kršenje limita važeće UN rezolucije); bez nje UN samo brani`
    };
  }
  return { allowed: true, code: null, reason: null };
}

function evaluateUnWarEntry(war, side) {
  if (war?.isUprising) {
    return { allowed: false, reason: 'UN ne može obavezati članice da uđu u rat nastao ustankom' };
  }
  return evaluateWarMandate(war, { side, missionMode: 'defend_only' });
}

// Razlog zbog kog rezolucija krsi pravila UN-a, ili null: mandat UN vojske, a za obavezu ulaska u rat samo strana.
function findUnWarRuleBreach(resolution, wars) {
  const warOf = (warId) => (wars ?? []).find((entry) => Number(entry.warId) === Number(warId));
  const mandate = resolution.warMandate;
  if (mandate?.side && warOf(mandate.warId)) {
    const verdict = evaluateWarMandate(warOf(mandate.warId), mandate);
    if (!verdict.allowed) return verdict.reason;
  }
  const entry = (resolution.measures ?? []).find((measure) => measure.measureType === 'war_entry' && measure.warSide
    && warOf(measure.warId) && !evaluateUnWarEntry(warOf(measure.warId), measure.warSide).allowed);
  return entry ? evaluateUnWarEntry(warOf(entry.warId), entry.warSide).reason : null;
}

export {
  canGrantOffensiveMandate,
  canSupportSide,
  evaluateUnWarEntry,
  evaluateWarMandate,
  findUnWarRuleBreach,
  isDefensiveMission,
  listOpposingViolations,
  oppositeWarSide
};
