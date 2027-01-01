// Predlozi UN rezolucija AI ministra spoljnih poslova (REQ-SW-565) — planovi.
import {
  enemiesByStrength,
  hasActiveMeasure,
  involvesUs,
  hitsUs,
  nameOf,
  opposingSide,
  ourWarSide,
  pickMissionMode,
  sideForceRatio
} from './foreignUnProposalHelpers.js';
import { canGrantOffensiveMandate, canSupportSide, isDefensiveMission } from '../un/warMandateRules.js';
import { buildUnTaxPayload } from './foreignUnTaxPlan.js';
import { buildImfBundlePayload, monthIndex } from './foreignUnImfBundle.js';

function planRepeal(world, snapshot, wars) {
  const repealing = new Set(snapshot.resolutions.filter((resolution) => resolution.status === 'pending')
    .flatMap((resolution) => (resolution.supersedes ?? []).map((entry) => Number(entry.resolutionId))));
  const target = snapshot.resolutions.find((resolution) => resolution.status === 'adopted' && !resolution.isRevoked
    && resolution.resolutionKind !== 'repeal' && !repealing.has(resolution.id) && hitsUs(world, resolution, wars));
  if (!target) return null;
  return {
    type: 'repeal',
    resolutionId: target.id,
    title: target.title,
    reason: `Predlog ukidanja rezolucije ${target.resolutionNumber} "${target.title}" (pogađa nas)`
  };
}

// UN brani nasu stranu; napad samo uz tesku povredu protivnika, a maticna drzava ne trazi mandat (REQ-SW-782).
function planWarMandate(world, snapshot, wars, points) {
  const covered = new Set(snapshot.resolutions.filter((resolution) => resolution.warMandate
    && (resolution.status === 'pending' || (resolution.status === 'adopted' && !resolution.isRevoked)))
    .map((resolution) => Number(resolution.warMandate.warId)));
  const war = wars.find((entry) => {
    const ourSide = ourWarSide(entry, world);
    return !covered.has(entry.warId) && ourSide && canSupportSide(entry, ourSide);
  });
  if (!war) return null;
  const side = ourWarSide(war, world);
  const enemySide = opposingSide(side);
  const aggressor = (war.sides[enemySide] ?? []).map((id) => nameOf(world.stateNames, id)).join(', ');
  const missionMode = canGrantOffensiveMandate(war, side)
    ? pickMissionMode(sideForceRatio(war, side, points, world.confederationOf))
    : 'defend_only';
  return {
    type: 'mandate',
    warId: war.warId,
    warName: war.name,
    side,
    missionMode,
    aggressor,
    reason: `Predlog mandata UN vojske (${missionMode}) u ratu "${war.name}" protiv (${aggressor})`
  };
}

// Svaki neprijatelj iz svakog rata, od najjaceg (REQ-SW-835): ne samo najjaci.
function planSanctions(world, snapshot, points) {
  const target = enemiesByStrength(world, points).find((id) => !hasActiveMeasure(snapshot, 'financial_sanctions', id));
  if (target == null) return null;
  const name = nameOf(world.stateNames, target);
  return {
    type: 'sanctions',
    targetId: target,
    targetName: name,
    reason: `Predlog rezolucije: finansijske sankcije državi ${name} (ratuje protiv nas)`
  };
}

// Svaki neprijatelj iz svakog rata, od najjaceg (REQ-SW-835): ne samo najjaci.
function planEmbargo(world, snapshot, points) {
  const target = enemiesByStrength(world, points).find((id) => !hasActiveMeasure(snapshot, 'arms_trade_embargo', id));
  if (target == null) return null;
  const name = nameOf(world.stateNames, target);
  return {
    type: 'embargo',
    targetId: target,
    targetName: name,
    reason: `Predlog rezolucije: embargo na oružje državi ${name} (ratuje protiv nas)`
  };
}

const PEACEKEEPING_RETRY_MONTHS = 12;

function planPeacekeeping(world, snapshot, wars, params) {
  const covered = new Set(snapshot.resolutions.filter(({ peacekeepingMission, status, isRevoked, decidedYear, decidedMonth }) => {
    if (!peacekeepingMission?.warId) return false;
    if (status === 'pending' || (status === 'adopted' && !isRevoked)) return true;
    if (status !== 'rejected' || snapshot.nowMonthIndex == null || decidedYear == null || decidedMonth == null) return false;
    return snapshot.nowMonthIndex - monthIndex(decidedYear, decidedMonth) < PEACEKEEPING_RETRY_MONTHS;
  }).map(({ peacekeepingMission }) => Number(peacekeepingMission.warId)));
  const war = [...wars].sort((left, right) => left.warId - right.warId).find(({ warId }) => !covered.has(warId));
  if (!war) return null;
  const durationTurns = Math.max(1, Math.min(60, Number(params.peacekeepingDurationTurns) || 12));
  return {
    type: 'peacekeeping',
    warId: war.warId,
    warName: war.name,
    durationTurns,
    reason: `Predlog mirovne misije UN (${durationTurns} poteza) zbog rata "${war.name}"`
  };
}

// Neutralna clanica UN trazi odbrambeni mandat za rat bez mandata (REQ-SW-835): UN brani stranu koja se
// otcijepila ili digla ustanak (nikad maticnu drzavu); odbijen predlog se ponavlja tek posle 12 mjeseci.
function planNeutralWarMandate(world, snapshot, wars) {
  const covered = new Set(snapshot.resolutions.filter(({ warMandate, status, isRevoked, decidedYear, decidedMonth }) => {
    if (!warMandate?.warId) return false;
    if (status === 'pending' || (status === 'adopted' && !isRevoked)) return true;
    if (status !== 'rejected' || snapshot.nowMonthIndex == null || decidedYear == null || decidedMonth == null) return false;
    return snapshot.nowMonthIndex - monthIndex(decidedYear, decidedMonth) < PEACEKEEPING_RETRY_MONTHS;
  }).map(({ warMandate }) => Number(warMandate.warId)));
  const war = [...wars].sort((left, right) => left.warId - right.warId)
    .find((entry) => entry.parentSide && !covered.has(entry.warId) && !involvesUs(entry, world));
  if (!war) return null;
  const side = opposingSide(war.parentSide);
  const aggressor = (war.sides[war.parentSide] ?? []).map((id) => nameOf(world.stateNames, id)).join(', ');
  return {
    type: 'mandate', warId: war.warId, warName: war.name, side, missionMode: 'defend_only', aggressor,
    reason: `Predlog odbrambenog mandata UN vojske u ratu "${war.name}" (zaštita od: ${aggressor})`
  };
}

function buildUnResolutionPayload(world, action) {
  if (action.type === 'un_tax') return buildUnTaxPayload(world, action);
  if (action.type === 'imf_bundle') return buildImfBundlePayload(world, action);
  if (action.type === 'repeal') {
    return {
      title: `Ukidanje: ${action.title}`.slice(0, 120),
      description: `${world.stateName} traži ukidanje rezolucije koja je pogađa.`,
      proposerStateId: world.stateId,
      resolutionKind: 'repeal',
      supersedesResolutionIds: [action.resolutionId]
    };
  }
  if (action.type === 'mandate') {
    return {
      title: `Mandat UN vojske: ${action.warName}`.slice(0, 120),
      description: isDefensiveMission(action.missionMode)
        ? `${world.stateName} traži da UN vojska brani njenu stranu i drži tampon zonu prema (${action.aggressor}).`
        : `${world.stateName} traži da UN vojska (${action.missionMode}) stane protiv (${action.aggressor}).`,
      proposerStateId: world.stateId,
      resolutionKind: 'new',
      warMandate: { warId: action.warId, side: action.side, missionMode: action.missionMode }
    };
  }
  if (action.type === 'peacekeeping') {
    return {
      title: `Mirovna misija: ${action.warName}`.slice(0, 120),
      description: `${world.stateName} predlaže mirovnu misiju UN zbog rata "${action.warName}".`,
      proposerStateId: world.stateId,
      resolutionKind: 'new',
      peacekeepingMission: { warId: action.warId, durationTurns: action.durationTurns }
    };
  }
  if (action.type === 'embargo') {
    return {
      title: `Embargo na oružje: ${action.targetName}`.slice(0, 120),
      description: `${world.stateName} traži embargo na trgovinu oružjem državi ${action.targetName}.`,
      proposerStateId: world.stateId,
      resolutionKind: 'new',
      measures: [{ measureType: 'arms_trade_embargo', stateIds: [action.targetId] }]
    };
  }
  return {
    title: `Finansijske sankcije: ${action.targetName}`.slice(0, 120),
    description: `${world.stateName} traži finansijske sankcije državi ${action.targetName} koja ratuje protiv nje.`,
    proposerStateId: world.stateId,
    resolutionKind: 'new',
    measures: [{ measureType: 'financial_sanctions', stateIds: [action.targetId] }]
  };
}

export {
  buildUnResolutionPayload,
  planEmbargo,
  planNeutralWarMandate,
  planPeacekeeping,
  planRepeal,
  planSanctions,
  planWarMandate
};
