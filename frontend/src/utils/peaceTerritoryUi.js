import {
  buildPeaceTerritorialPlan,
  createDomainContext,
  createHexGrid,
  selectTransferLocals,
  zoneKey
} from './mapEngine.js';

// Stanje mape za formu mira: zapisani drzaoci (bez napretka frontova), zvanicne
// drzave i aktivne bitke sa lokalnim indeksima podrucja.
function buildPeaceMapContext(record) {
  if (!record?.map) return null;
  const { map } = record;
  const grid = createHexGrid(map.cols, map.rows);
  const domain = createDomainContext(grid, map.landCells);
  const toLocals = (cells) => cells.map((cell) => domain.localByCell.get(cell)).filter((local) => local !== undefined);
  const battles = record.battles.map((battle) => ({
    ...battle, targetLocals: toLocals(battle.targetCells), backlineLocals: toLocals(battle.backlineCells)
  }));
  return { map, grid, domain, holders: [...map.holders], officials: [...map.officials], battles };
}

function addParticipantStates(target, participant, confederationMembers) {
  if (participant.stateId === null || participant.stateId === undefined) return;
  target.push(Number(participant.stateId));
  (confederationMembers?.[participant.stateId] ?? []).forEach((member) => target.push(Number(member.stateId)));
}

// Strane drzava u ratu i parovi koji ostaju aktivni protivnici posle sporazuma.
function resolvePeaceOpposition({ war, confederationMembers, exitingIds, willEndWar }) {
  const sideByState = new Map();
  const ambiguous = new Set();
  const activeBySide = { A: [], B: [] };
  const exiting = new Set(exitingIds.map(Number));
  (war.participants ?? []).forEach((participant) => {
    const states = [];
    addParticipantStates(states, participant, confederationMembers);
    states.forEach((stateId) => {
      if (sideByState.has(stateId) && sideByState.get(stateId) !== participant.side) ambiguous.add(stateId);
      sideByState.set(stateId, participant.side);
    });
    if (!willEndWar && participant.status === 'active' && !exiting.has(Number(participant.id))) {
      activeBySide[participant.side].push(...states);
    }
  });
  ambiguous.forEach((stateId) => sideByState.delete(stateId));
  const activeA = new Set(activeBySide.A);
  const activeB = new Set(activeBySide.B);
  const stillOpposed = (left, right) => (activeA.has(left) && activeB.has(right)) || (activeB.has(left) && activeA.has(right));
  return { sideByState, stillOpposed };
}

// Zatvaranje bitke na trenutnoj liniji (isto kao settleBattle): round(|front| / celija)
// celija od prvih u podrucju, pa povratak saveznicima dobitnika (REQ-SW-133).
function settleBattlesOnMap(context, holders, battles, sideByState) {
  const gains = [];
  const cellsOf = (stateId) => holders.reduce((count, holder) => count + (holder === stateId ? 1 : 0), 0);
  battles.forEach((battle) => {
    const front = Number(battle.frontPosition) || 0;
    if (front === 0) return;
    const advancing = front > 0;
    const gainer = advancing ? battle.attackerStateId : battle.defenderStateId;
    const loser = advancing ? battle.defenderStateId : battle.attackerStateId;
    const count = Math.min(cellsOf(loser), Math.round(Math.abs(front) / context.map.cellKm2));
    const locals = selectTransferLocals({
      domain: context.domain, holders, fromStateId: loser, toStateId: gainer, count,
      preferredLocals: advancing ? battle.targetLocals : battle.backlineLocals
    });
    locals.forEach((local) => {
      holders[local] = gainer;
    });
    const allyLocals = locals.filter((local) => {
      const official = context.officials[local];
      return official !== gainer && sideByState.has(official) && sideByState.get(official) === sideByState.get(gainer);
    });
    allyLocals.forEach((local) => {
      holders[local] = context.officials[local];
    });
    gains.push({
      battleId: battle.id, name: battle.name, gainer, loser, km2: Math.abs(front), locals,
      allyReturns: allyLocals.map((local) => ({ local, stateId: context.officials[local] }))
    });
  });
  return gains;
}

// Projekcija mira istim redosledom kao server (REQ-SW-139): bitke koje se zatvaraju,
// povratak saveznicima i okupacione zone; bitke koje nastavljaju ostaju rezervisane.
function projectPeaceTerritory(context, { opposition, principle, decisions, settledBattleIds = [] }) {
  if (!context) return { battleGains: [], plan: null, results: [], allyReturns: [], holders: [], officials: [] };
  const holders = [...context.holders];
  const settledIds = new Set(settledBattleIds.map(Number));
  const settled = context.battles.filter((battle) => settledIds.has(Number(battle.id)));
  const battleGains = principle ? settleBattlesOnMap(context, holders, settled, opposition.sideByState) : [];
  const reserved = new Set();
  context.battles.filter((battle) => !principle || !settledIds.has(Number(battle.id))).forEach((battle) => {
    [...battle.targetLocals, ...battle.backlineLocals].forEach((local) => reserved.add(local));
  });
  const plan = buildPeaceTerritorialPlan({
    domain: context.domain,
    holders,
    officials: context.officials,
    sideByState: opposition.sideByState,
    isStillOpposed: opposition.stillOpposed,
    principle,
    decisions,
    reserved
  });
  return {
    battleGains, plan, reserved, results: plan.zones, allyReturns: plan.allyReturns, holders: plan.holders, officials: plan.officials
  };
}

// Udeo vracanja za zonu; null vraca zonu na princip sporazuma.
function setZoneShare(decisions, zone, share) {
  const rest = decisions.filter((entry) => zoneKey(entry.holderStateId, entry.officialStateId) !== zone.key);
  return share === null ? rest : [...rest, { holderStateId: zone.holderStateId, officialStateId: zone.officialStateId, returnShare: share }];
}

function toggleZoneDecision(decisions, zone) {
  return setZoneShare(decisions, zone, zone.returnShare >= 1 ? 0 : 1);
}

function findZoneAtLocal(results, local) {
  return results.find((zone) => zone.locals.includes(local)) ?? null;
}

export {
  buildPeaceMapContext,
  findZoneAtLocal,
  projectPeaceTerritory,
  resolvePeaceOpposition,
  setZoneShare,
  toggleZoneDecision
};
