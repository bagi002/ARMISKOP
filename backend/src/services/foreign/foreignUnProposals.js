import { loadLatestArmyPoints, listActiveWarSides } from '../../repositories/premier/premierWarRepository.js';

// Predlozi rezolucija i izlazak iz UN (REQ-SW-437, REQ-SW-446, REQ-SW-447). Najvise jedan nas predlog ceka glasanje;
// prednost: ukidanje rezolucije protiv nas, pa mandat UN vojske protiv agresora, pa sankcije protivniku.
const HARMFUL_MEASURES = new Set(['war_neutrality', 'arms_trade_embargo', 'financial_sanctions']);

function nameOf(world, id) {
  return world.stateNames.get(id) ?? `Drzava ${id}`;
}

function hitsUs(world, resolution, wars) {
  if ((resolution.targetStateIds ?? []).some((id) => world.ownStates.has(Number(id)))) return true;
  const measureHit = (resolution.measures ?? []).some((measure) => HARMFUL_MEASURES.has(measure.measureType) && measure.isInForce !== false
    && (measure.states ?? []).some((entry) => world.ownStates.has(entry.stateId)));
  if (measureHit) return true;
  const mandate = resolution.warMandate;
  const war = mandate ? wars.find((entry) => entry.warId === Number(mandate.warId)) : null;
  return Boolean(war && war.sides[mandate.side === 'A' ? 'B' : 'A'].some((id) => world.ownStates.has(id)));
}

function planRepeal(world, snapshot, wars) {
  const repealing = new Set(snapshot.resolutions.filter((resolution) => resolution.status === 'pending')
    .flatMap((resolution) => (resolution.supersedes ?? []).map((entry) => Number(entry.resolutionId))));
  const target = snapshot.resolutions.find((resolution) => resolution.status === 'adopted' && !resolution.isRevoked
    && resolution.resolutionKind !== 'repeal' && !repealing.has(resolution.id) && hitsUs(world, resolution, wars));
  if (!target) return null;
  return {
    type: 'repeal', resolutionId: target.id, title: target.title,
    reason: `Predlog ukidanja rezolucije ${target.resolutionNumber} "${target.title}" (pogadja nas)`
  };
}

// Agresor je strana A; mandat trazimo za stranu B kada smo na njoj mi ili nas saveznik.
function planWarMandate(world, snapshot, wars) {
  const covered = new Set(snapshot.resolutions.filter((resolution) => resolution.warMandate
    && (resolution.status === 'pending' || (resolution.status === 'adopted' && !resolution.isRevoked)))
    .map((resolution) => Number(resolution.warMandate.warId)));
  const war = wars.find((entry) => !covered.has(entry.warId)
    && entry.sides.B.some((id) => world.ownStates.has(id) || world.allies.has(id)));
  if (!war) return null;
  const aggressor = war.sides.A.map((id) => nameOf(world, id)).join(', ');
  return {
    type: 'mandate', warId: war.warId, warName: war.name, aggressor,
    reason: `Predlog mandata UN vojske u ratu "${war.name}" protiv agresora (${aggressor})`
  };
}

async function planSanctions(world) {
  if (!world.enemies.size) return null;
  const points = await loadLatestArmyPoints(world.simulationId);
  const target = [...world.enemies].sort((left, right) => (points.get(right) ?? 0) - (points.get(left) ?? 0) || left - right)[0];
  const name = nameOf(world, target);
  return { type: 'sanctions', targetId: target, targetName: name, reason: `Predlog rezolucije: finansijske sankcije drzavi ${name} (ratuje protiv nas)` };
}

async function planUnProposal(world, params, snapshot) {
  if (!params.proposeRepeal && !params.proposeWarMandate && !params.proposeSanctions) return null;
  if (snapshot.resolutions.some((resolution) => resolution.status === 'pending' && resolution.proposerStateId === world.stateId)) return null;
  const wars = await listActiveWarSides(world.simulationId);
  return (params.proposeRepeal ? planRepeal(world, snapshot, wars) : null)
    ?? (params.proposeWarMandate ? planWarMandate(world, snapshot, wars) : null)
    ?? (params.proposeSanctions ? await planSanctions(world) : null);
}

function planLeaveUn(world, params) {
  if (!params.leaveUn || world.unMeasureCount < params.leaveUnMeasures) return null;
  return { type: 'leave', reason: `Izlazak iz UN: na nas vazi ${world.unMeasureCount} mjera UN (prag ${params.leaveUnMeasures})` };
}

function buildResolutionPayload(world, action) {
  if (action.type === 'repeal') {
    return {
      title: `Ukidanje: ${action.title}`.slice(0, 120), description: `${world.stateName} trazi ukidanje rezolucije koja je pogadja.`,
      proposerStateId: world.stateId, resolutionKind: 'repeal', supersedesResolutionIds: [action.resolutionId]
    };
  }
  if (action.type === 'mandate') {
    return {
      title: `Mandat UN vojske: ${action.warName}`.slice(0, 120), description: `${world.stateName} trazi da UN vojska stane protiv agresora (${action.aggressor}).`,
      proposerStateId: world.stateId, resolutionKind: 'new', warMandate: { warId: action.warId, side: 'B' }
    };
  }
  return {
    title: `Finansijske sankcije: ${action.targetName}`.slice(0, 120), description: `${world.stateName} trazi finansijske sankcije drzavi ${action.targetName} koja ratuje protiv nje.`,
    proposerStateId: world.stateId, resolutionKind: 'new', measures: [{ measureType: 'financial_sanctions', stateIds: [action.targetId] }]
  };
}

export { buildResolutionPayload, planLeaveUn, planUnProposal };
