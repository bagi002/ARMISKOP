import {
  NEW_STATE_TURNS, PREMIER_POST, compareRemainingService, isExileArmyReady, listLastingCandidates, pickUprisingTarget, projectAppointment
} from '../../../../shared/government/index.js';
import { nextCabinetReshuffleTurn } from '../../../../shared/government/cabinetReshufflePolicy.js';
import { listRecentlyIndependentStates } from '../../repositories/confederation/independenceCrisisRepository.js';
import { invalidatePhaseCache } from '../../repositories/cache/phaseCache.js';
import { listActiveWarSides, loadLatestArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { findLastCabinetReshuffleTurn, listStateGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { attempt } from '../general/generalReport.js';
import { appointEngineerToPost } from '../government/governmentAppointment.js';
import { loadCabinetCandidatePool } from '../government/cabinetCandidateService.js';
import { claimMinisterPromotion } from '../government/governmentReshuffleService.js';
import { getUprisingOptionsRecord, launchUprisingRecord } from '../simulationUprisingService.js';
import { createOccupiedHandler } from './interiorOccupiedHandler.js';

// Ministar unutrasnjih poslova (REQ-SW-430..432, REQ-SW-725): izbor premijera, okupirani gradovi, ustanak.

async function planSuccessor(world, params, turnNumber) {
  const posts = await listStateGovernmentPosts(world.stateId);
  if (posts.some((entry) => entry.post === PREMIER_POST)) return { actions: [], skipped: [], notes: ['Drzava ima premijera.'] };
  const busy = params.allowMinisters ? new Set() : new Set(posts.map((entry) => entry.engineer?.id));
  const pool = await loadCabinetCandidatePool(world.simulationId, world.stateId, { busyIds: busy });
  // Lokalni prvo; rezerva konfederacije samo kada nema lokalnog slobodnog kandidata (REQ-SW-725).
  // Clanovi tudjih vlada se ne uzimaju (npr. KF iz vlade republike), a kandidat pred penzijom samo kad nema drugog (REQ-SW-777).
  const ownIds = new Set(posts.map((entry) => entry.engineer.id));
  const available = pool.candidates.filter(({ id }) => ownIds.has(id) || !pool.governmentIds.has(id));
  // Ministar na mjestu premijera trosi razmak rekonstrukcije; dok traje, prednost imaju kandidati van vlade.
  const nextReshuffle = nextCabinetReshuffleTurn(await findLastCabinetReshuffleTurn(world.stateId));
  const outside = available.filter(({ id }) => !ownIds.has(id));
  const allowed = nextReshuffle !== null && turnNumber < nextReshuffle && outside.length ? outside : available;
  const sourceList = allowed.length ? allowed : pool.fallbackCandidates;
  const lasting = listLastingCandidates(sourceList, turnNumber);
  const candidates = (lasting.length ? lasting : sourceList)
    .map((engineer) => ({
      ...engineer,
      score: projectAppointment(posts, PREMIER_POST, engineer, turnNumber).coordination - 1
    }))
    .sort((left, right) => right.score - left.score || compareRemainingService(left, right, turnNumber) || (right.level ?? 0) - (left.level ?? 0) || left.id - right.id);
  if (!candidates.length) return { actions: [], skipped: ['Drzava nema slobodnog inzenjera za premijera.'], notes: [] };
  const pick = candidates[0];
  const via = pool.source === 'confederation' ? ' iz konfederacije' : '';
  return {
    actions: [{ engineer: pick, reason: `Premijer: imenovan ${pick.name}${via} (koordinacija +${Math.round(pick.score * 100)}%)` }],
    skipped: [],
    notes: pool.source === 'confederation' ? ['Kandidat iz rezerve konfederacije.'] : []
  };
}

async function executeSuccessor({ simulationId, world, plan, report, turnNumber }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, async () => {
      const state = { id: world.stateId, name: world.stateName };
      await withTransaction(async () => {
        const posts = await listStateGovernmentPosts(world.stateId);
        if (posts.some((entry) => entry.engineer.id === action.engineer.id)) await claimMinisterPromotion({ simulationId, state, turnNumber });
        await appointEngineerToPost({ simulationId, state, post: PREMIER_POST, engineer: action.engineer, posts, turnNumber });
      });
    });
  }
}

async function planUprising(world, params) {
  const options = await getUprisingOptionsRecord(world.simulationId, world.stateId);
  if (!options.canLaunch) return { actions: [], skipped: [], notes: [options.reason] };
  const points = await loadLatestArmyPoints(world.simulationId);
  // Priprema (REQ-SW-703): bez dovoljno vojske vlada u egzilu jos gradi gerilu.
  if (!isExileArmyReady(points.get(world.stateId) ?? 0, params)) {
    return { actions: [], skipped: [], notes: [`Priprema: gradimo gerilu (vojni poeni ${Math.round(points.get(world.stateId) ?? 0)} od ${params.minOwnPoints ?? 1}).`] };
  }
  const atWar = new Set((await listActiveWarSides(world.simulationId)).flatMap((war) => [...war.sides.A, ...war.sides.B]));
  const { pick, skipped } = pickUprisingTarget(options.targets, {
    ourPoints: points.get(world.stateId) ?? 0, pointsOf: (id) => points.get(id) ?? 0, atWar,
    newlyIndependent: await listRecentlyIndependentStates(world.simulationId, NEW_STATE_TURNS)
  }, params);
  if (!pick) return { actions: [], skipped, notes: ['Nijedna meta ne ispunjava uslove ustanka.'] };
  return {
    actions: [{ targetId: pick.target.stateId, reason: `Ustanak u drzavi ${pick.target.name}: ${pick.target.cities.length} gradova, ${pick.population} stanovnika (${pick.reason})` }],
    skipped, notes: []
  };
}

async function executeUprising({ simulationId, world, plan, report }) {
  for (const action of plan.actions) {
    await attempt(report, `Zahtjev za odobrenje: ${action.reason}`, () => launchUprisingRecord(simulationId, world.stateId, { targetStateId: action.targetId }));
    // Ustanak mijenja drzaoce celija; ostale drzave faze citaju svjezu mapu (REQ-SW-476).
    invalidatePhaseCache();
  }
}

const INTERIOR_HANDLERS = Object.freeze({
  'interior.successor': { plan: planSuccessor, execute: executeSuccessor },
  'interior.occupied': createOccupiedHandler(),
  'interior.uprising': { plan: planUprising, execute: executeUprising }
});

export { INTERIOR_HANDLERS };
