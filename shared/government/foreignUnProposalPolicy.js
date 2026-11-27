// Predlozi UN rezolucija AI ministra spoljnih poslova (REQ-SW-565).
import { involvesUs, wantsProposal } from './foreignUnProposalHelpers.js';
import {
  planEmbargo,
  planPeacekeeping,
  planRepeal,
  planSanctions,
  planWarMandate
} from './foreignUnProposalPlans.js';
import { planUnTax } from './foreignUnTaxPlan.js';

function pickUnProposal(world, params, snapshot, wars, points = new Map()) {
  const atWar = wars.some((war) => involvesUs(war, world) || world.enemies?.size > 0);
  if (snapshot.resolutions.some((resolution) => resolution.status === 'pending' && resolution.proposerStateId === world.stateId)) {
    return null;
  }
  if (wantsProposal(params, 'proposeRepeal', atWar)) {
    const repeal = planRepeal(world, snapshot, wars);
    if (repeal) return repeal;
  }
  if (wantsProposal(params, 'proposeWarMandate', atWar)) {
    const mandate = planWarMandate(world, snapshot, wars, points);
    if (mandate) return mandate;
  }
  if (wantsProposal(params, 'proposeSanctions', atWar)) {
    const sanctions = planSanctions(world, snapshot, points);
    if (sanctions) return sanctions;
  }
  if (wantsProposal(params, 'proposeSanctions', atWar) || wantsProposal(params, 'proposeEmbargo', atWar)) {
    const embargo = planEmbargo(world, snapshot, points);
    if (embargo) return embargo;
  }
  if (wantsProposal(params, 'proposePeacekeeping', atWar)) {
    const peacekeeping = planPeacekeeping(world, snapshot, wars, params);
    if (peacekeeping) return peacekeeping;
  }
  // U miru i bez drugih predloga: UN bez takse nema prihod (REQ-SW-717).
  return planUnTax(world, snapshot, params);
}

export { hitsUs, ourWarSide, pickMissionMode, wantsProposal } from './foreignUnProposalHelpers.js';
export {
  buildUnResolutionPayload,
  planEmbargo,
  planPeacekeeping,
  planRepeal,
  planSanctions,
  planWarMandate
} from './foreignUnProposalPlans.js';
export { buildUnTaxPayload, liveGlobalTaxPercent, planUnTax } from './foreignUnTaxPlan.js';
export { pickUnProposal };
