import { computeBattleAreas, selectTransferLocals } from './mapEngine.js';
import { cellsToLocals, resolveClauseCarrierStateId } from './peaceTerritorySelectionUi.js';

// Odredbe o korekciji redom kojim su dodate, istim izborom celija kao server:
// izabrane celije ili round(km2 / celija) duz granice (od tacke ako je zadata).
function simulateClauseTransfers({ context, holders, officials, clauses, participants }) {
  const nextHolders = [...holders];
  const nextOfficials = [...officials];
  const moves = clauses.map((clause) => {
    if (clause.type !== 'territory_transfer' || !context) return null;
    const fromStateId = resolveClauseCarrierStateId(participants, clause, 'from');
    const toStateId = resolveClauseCarrierStateId(participants, clause, 'to');
    if (!fromStateId || !toStateId) return null;
    let locals;
    let km2;
    if (clause.mapCells?.length) {
      locals = cellsToLocals(context, clause.mapCells);
      km2 = locals.length * context.map.cellKm2;
    } else {
      km2 = Number(clause.amountKm2) || 0;
      const held = nextHolders.filter((holder) => holder === fromStateId).length;
      const count = Math.min(held, Math.round(km2 / context.map.cellKm2));
      const areas = clause.mapAnchor ? computeBattleAreas({
        domain: context.domain, holders: nextHolders, attackerStateId: toStateId, defenderStateId: fromStateId,
        anchor: clause.mapAnchor, widthFactor: clause.mapAnchor.widthFactor, targetCellCount: count, backlineCellCount: 0
      }) : null;
      locals = selectTransferLocals({
        domain: context.domain, holders: nextHolders, fromStateId, toStateId, count,
        preferredLocals: areas && !areas.error ? areas.target : []
      });
    }
    locals.forEach((local) => {
      nextHolders[local] = toStateId;
      nextOfficials[local] = toStateId;
    });
    return { fromStateId, toStateId, km2, locals };
  });
  return { holders: nextHolders, officials: nextOfficials, moves };
}

function createBalance() {
  const balance = new Map();
  const add = (stateId, key, amount) => {
    if (!stateId || !amount) return;
    const entry = balance.get(stateId) ?? { stateId, battles: 0, allies: 0, zones: 0, transfers: 0, recognized: 0 };
    entry[key] += amount;
    balance.set(stateId, entry);
  };
  return { balance, add };
}

// Bilans km2 po drzavi (REQ-SW-139): bitke, povratak saveznicima, vracene zone, odredbe
// i priznata (pripojena) teritorija; neto = zbir svih osim priznate.
function summarizeTerritoryBalance({ projection, clauseMoves = [], cellKm2 }) {
  const { balance, add } = createBalance();
  const move = (key, fromStateId, toStateId, km2) => {
    add(fromStateId, key, -km2);
    add(toStateId, key, km2);
  };
  projection.battleGains.forEach((gain) => {
    move('battles', gain.loser, gain.gainer, gain.km2);
    gain.allyReturns.forEach((entry) => move('allies', gain.gainer, entry.stateId, cellKm2));
  });
  projection.allyReturns.forEach((zone) => move('allies', zone.holderStateId, zone.officialStateId, zone.returnLocals.length * cellKm2));
  projection.results.forEach((zone) => {
    move('zones', zone.holderStateId, zone.officialStateId, zone.returnLocals.length * cellKm2);
    add(zone.holderStateId, 'recognized', zone.annexLocals.length * cellKm2);
  });
  clauseMoves.filter(Boolean).forEach((entry) => move('transfers', entry.fromStateId, entry.toStateId, entry.km2));
  return [...balance.values()].map((entry) => ({
    ...entry, net: entry.battles + entry.allies + entry.zones + entry.transfers
  }));
}

function describeExchange(plan, sideNames, cellKm2) {
  if (!plan?.exchange) return null;
  const { heldBySide, exchangedCells } = plan.exchange;
  return {
    heldA: heldBySide.A * cellKm2,
    heldB: heldBySide.B * cellKm2,
    exchanged: exchangedCells * cellKm2,
    keptA: (heldBySide.A - exchangedCells) * cellKm2,
    keptB: (heldBySide.B - exchangedCells) * cellKm2,
    sideNames
  };
}

export { describeExchange, simulateClauseTransfers, summarizeTerritoryBalance };
