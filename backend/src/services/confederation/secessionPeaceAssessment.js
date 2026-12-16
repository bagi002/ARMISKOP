import {
  assessSecessionLoss, assessSecessionWarFatigue, isLosingFrontAt, outcomeForWinner
} from '../../../../shared/confederation/index.js';

function assessSecessionFront(war, stateId, map, points, memberIds = []) {
  const side = war.sides.A.includes(stateId) ? 'A' : 'B';
  const us = new Set(war.sides[side]);
  const them = new Set(war.sides[side === 'A' ? 'B' : 'A']);
  const front = {
    ourPoints: [...us].reduce((sum, id) => sum + (points.get(id) ?? 0), 0),
    theirPoints: [...them].reduce((sum, id) => sum + (points.get(id) ?? 0), 0),
    weHold: 0, theyHold: 0, ourTerritory: 0, theirTerritory: 0
  };
  // I teritorija neaktivne clanice moze biti meta rata konfederacije.
  const federalTerritory = us.has(war.crisis.confederationStateId) ? us : them;
  const opposingTerritory = federalTerritory === us ? them : us;
  memberIds.filter((id) => !opposingTerritory.has(id)).forEach((id) => federalTerritory.add(id));
  (map?.officials ?? []).forEach((official, local) => {
    const holder = map.holders[local];
    if (us.has(official)) {
      front.ourTerritory += 1;
      if (them.has(holder)) front.theyHold += 1;
    } else if (them.has(official)) {
      front.theirTerritory += 1;
      if (us.has(holder)) front.weHold += 1;
    }
  });
  return front;
}

function losingSecessionFront(front, params) {
  return isLosingFrontAt(front, params.lostTerritoryPercent);
}

function secessionRole(crisis, stateId) {
  return Number(stateId) === Number(crisis.republicStateId) ? 'republic' : 'confederation';
}

// Issue #322: republika duze odbija povratak (REQ-SW-845); KF koristi prag premijera.
function assessSecessionLossFor(crisis, stateId, front, params, duration = 0) {
  return assessSecessionLoss({ role: secessionRole(crisis, stateId), front, duration }, params);
}

function losingSecessionFrontFor(crisis, stateId, front, params, duration = 0) {
  return assessSecessionLossFor(crisis, stateId, front, params, duration).losing;
}

// KF posle predugog rata priznaje nezavisnost dok republika ne gubi (REQ-SW-846); front je iz ugla KF.
function assessConfederationFatigue(front, params, { duration = 0, lobbySupport = 0 } = {}) {
  const republicLoss = assessSecessionLoss({ role: 'republic', front: opposingSecessionFront(front), duration }, params);
  return assessSecessionWarFatigue({ duration, lobbySupport, republicLosing: republicLoss.losing });
}

function describeSecessionLoss(front, params, threshold = params.lostTerritoryPercent) {
  const percent = (100 * front.theyHold / front.ourTerritory).toFixed(1);
  return `okupirano ${front.theyHold} od ${front.ourTerritory} zvaničnih ćelija (${percent}%, prag ${threshold}%)`;
}

function opposingSecessionFront(front) {
  return {
    ourPoints: front.theirPoints, theirPoints: front.ourPoints,
    weHold: front.theyHold, theyHold: front.weHold,
    ourTerritory: front.theirTerritory, theirTerritory: front.ourTerritory
  };
}

// context = { duration, lobbySupport }: potezi rata i podrska republici (Issue #322).
function decideSecessionOutcome(crisis, stateId, outcome, front, params, context = {}) {
  if (outcome === outcomeForWinner(crisis, stateId)) {
    return { accept: true, reason: 'ponuda priznaje nas cilj rata' };
  }
  if (secessionRole(crisis, stateId) === 'confederation') {
    const fatigue = assessConfederationFatigue(front, params, context);
    if (fatigue.tooLong) return { accept: true, reason: fatigue.reason };
  }
  const loss = assessSecessionLossFor(crisis, stateId, front, params, context.duration ?? 0);
  if (loss.losing) return { accept: true, reason: 'gubimo dovoljno teritorije da prihvatimo ishod' };
  return { accept: false, reason: loss.reason ?? 'na terenu jos nema uslova da odustanemo od cilja rata' };
}

export {
  assessConfederationFatigue, assessSecessionFront, assessSecessionLossFor, decideSecessionOutcome, describeSecessionLoss,
  losingSecessionFront, losingSecessionFrontFor, opposingSecessionFront, secessionRole
};
