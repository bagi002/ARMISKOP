import { collectOccupationZones, zoneKey } from './peaceSettlement.js';
import { allocateLargestRemainder, orderLocalsFromOwner } from './peaceZoneOrdering.js';

function clampShare(value) {
  return Math.min(1, Math.max(0, value));
}

function findDecision(decisions, key) {
  return decisions?.find((item) => zoneKey(item.holderStateId, item.officialStateId) === key) ?? null;
}

// Udeo vracanja zadat za zonu: returnShare (0..1) ili stari unos decision annex/return.
function resolveOverrideShare(decisions, key) {
  const entry = findDecision(decisions, key);
  if (!entry) return null;
  if (entry.returnShare !== undefined && entry.returnShare !== null && Number.isFinite(Number(entry.returnShare))) {
    return clampShare(Number(entry.returnShare));
  }
  if (entry.decision === 'return') return 1;
  if (entry.decision === 'annex') return 0;
  return null;
}

function pickLocals(zone, cells, domain) {
  const chosen = new Set(cells.map(Number));
  return new Set(zone.settledLocals.filter((local) => chosen.has(Number(domain.cells[local]))));
}

// Broj celija za vracanje po zoni; razmena vraca min(zauzeca strana) sa obe strane.
// Rucni spisak (returnCells, opciono keepCells) vraca tacno te celije; bez keepCells
// ostatak zone ostaje drzaocu, a sa njim celije van oba spiska su nerasporedjene.
// Kod principa 'manual' zona bez odluke je cela nerasporedjena.
function resolveReturnCounts(zones, principle, decisions, domain) {
  zones.forEach((zone) => {
    const entry = findDecision(decisions, zone.key);
    zone.isManual = Array.isArray(entry?.returnCells);
    if (zone.isManual) {
      zone.manualReturn = pickLocals(zone, entry.returnCells, domain);
      zone.manualKeep = Array.isArray(entry.keepCells) ? pickLocals(zone, entry.keepCells, domain) : null;
      zone.isOverride = true;
      zone.returnCount = zone.manualReturn.size;
      return;
    }
    const share = resolveOverrideShare(decisions, zone.key);
    zone.isOverride = share !== null || principle === 'manual';
    zone.isUnassigned = share === null && principle === 'manual';
    zone.returnCount = share === null ? 0 : Math.round(share * zone.settledLocals.length);
  });
  const pool = zones.filter((zone) => !zone.isOverride);
  const heldBySide = { A: 0, B: 0 };
  pool.forEach((zone) => {
    heldBySide[zone.holderSide] += zone.settledLocals.length;
  });
  let exchangedCells = 0;
  if (principle === 'exchange') {
    exchangedCells = Math.min(heldBySide.A, heldBySide.B);
    ['A', 'B'].forEach((side) => {
      const sideZones = pool.filter((zone) => zone.holderSide === side);
      const counts = allocateLargestRemainder(exchangedCells, sideZones.map((zone) => zone.settledLocals.length));
      sideZones.forEach((zone, index) => {
        zone.returnCount = counts[index];
      });
    });
  } else {
    pool.forEach((zone) => {
      zone.returnCount = principle === 'status_quo_ante' ? zone.settledLocals.length : 0;
    });
  }
  return { heldBySide, exchangedCells };
}

function pairFilter(sideByState, predicate) {
  return (holder, official) => sideByState.has(holder) && sideByState.has(official)
    && predicate(sideByState.get(holder), sideByState.get(official), holder, official);
}

// Plan teritorijalnog razgranicenja mira (REQ-SW-134): povratak saveznicima, pa
// okupacione zone po principu i udelima. Cista funkcija; isti ulaz daje isti plan
// na serveru i u formi. sideByState: Map drzava -> 'A' | 'B'.
// unassignedAs: 'annex' (server) priznaje nerasporedjene celije drzaocu; bez njega ostaju srafirane.
function buildPeaceTerritorialPlan({
  domain, holders, officials, sideByState, isStillOpposed, principle, decisions = [], reserved = new Set(), unassignedAs = null
}) {
  const nextHolders = [...holders];
  const nextOfficials = [...officials];
  if (!principle) return { holders: nextHolders, officials: nextOfficials, allyReturns: [], zones: [], exchange: null };
  const isFree = (local) => !reserved.has(local);

  const allyReturns = collectOccupationZones({
    holders, officials, includePair: pairFilter(sideByState, (holderSide, officialSide) => holderSide === officialSide)
  }).map((zone) => {
    const returnLocals = zone.locals.filter(isFree);
    returnLocals.forEach((local) => {
      nextHolders[local] = zone.officialStateId;
    });
    return { ...zone, settledLocals: returnLocals, returnLocals, annexLocals: [] };
  });

  const zones = collectOccupationZones({
    holders: nextHolders,
    officials,
    includePair: pairFilter(sideByState, (holderSide, officialSide, holder, official) => holderSide !== officialSide
      && !isStillOpposed(holder, official))
  }).map((zone) => ({ ...zone, settledLocals: zone.locals.filter(isFree), holderSide: sideByState.get(zone.holderStateId) }));
  const exchange = resolveReturnCounts(zones, principle, decisions, domain);

  const baseHolders = [...nextHolders];
  zones.forEach((zone) => {
    const ordered = orderLocalsFromOwner({
      neighbors: domain.neighbors, holders: baseHolders, locals: zone.settledLocals, ownerStateId: zone.officialStateId
    });
    if (zone.isManual) {
      zone.returnLocals = ordered.filter((local) => zone.manualReturn.has(local));
      zone.annexLocals = ordered.filter((local) => !zone.manualReturn.has(local) && (!zone.manualKeep || zone.manualKeep.has(local)));
    } else if (zone.isUnassigned) {
      zone.returnLocals = [];
      zone.annexLocals = [];
    } else {
      zone.returnLocals = ordered.slice(0, zone.returnCount);
      zone.annexLocals = ordered.slice(zone.returnCount);
    }
    const assigned = new Set([...zone.returnLocals, ...zone.annexLocals]);
    zone.unassignedLocals = ordered.filter((local) => !assigned.has(local));
    if (unassignedAs === 'annex') {
      zone.annexLocals = [...zone.annexLocals, ...zone.unassignedLocals];
      zone.unassignedLocals = [];
    }
    zone.returnShare = zone.settledLocals.length > 0 ? zone.returnCount / zone.settledLocals.length : 0;
    zone.returnLocals.forEach((local) => {
      nextHolders[local] = zone.officialStateId;
    });
    zone.annexLocals.forEach((local) => {
      nextOfficials[local] = zone.holderStateId;
    });
  });

  return { holders: nextHolders, officials: nextOfficials, allyReturns, zones, exchange };
}

export { buildPeaceTerritorialPlan, resolveOverrideShare };
