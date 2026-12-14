import { outcomeForWinner } from '../../../../shared/confederation/index.js';
import { hasDecisiveLead } from '../../../../shared/government/index.js';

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
  return front.theyHold > front.weHold
    && !hasDecisiveLead(front.ourPoints, front.theirPoints)
    && front.ourTerritory > 0
    && front.theyHold * 100 >= front.ourTerritory * params.lostTerritoryPercent;
}

function describeSecessionLoss(front, params) {
  const percent = (100 * front.theyHold / front.ourTerritory).toFixed(1);
  return `okupirano ${front.theyHold} od ${front.ourTerritory} zvaničnih ćelija (${percent}%, prag ${params.lostTerritoryPercent}%)`;
}

function opposingSecessionFront(front) {
  return {
    ourPoints: front.theirPoints, theirPoints: front.ourPoints,
    weHold: front.theyHold, theyHold: front.weHold,
    ourTerritory: front.theirTerritory, theirTerritory: front.ourTerritory
  };
}

function decideSecessionOutcome(crisis, stateId, outcome, front, params) {
  if (outcome === outcomeForWinner(crisis, stateId)) {
    return { accept: true, reason: 'ponuda priznaje nas cilj rata' };
  }
  const accept = losingSecessionFront(front, params);
  return { accept, reason: accept ? 'gubimo dovoljno teritorije da prihvatimo ishod'
    : 'na terenu jos nema uslova da odustanemo od cilja rata' };
}

export { assessSecessionFront, decideSecessionOutcome, describeSecessionLoss, losingSecessionFront, opposingSecessionFront };
