import { all } from '../../config/database.js';
import { loadConfederationMembers } from '../../repositories/confederationMembershipRepository.js';
import { findChronicleEdition } from '../../repositories/simulationChronicleRepository.js';
import { listPlayerTurnReports } from '../../repositories/turnReport/turnReportRepository.js';
import { editionStories } from '../chronicle/chronicleEditionFilters.js';
import { buildHomeMatcher } from '../chronicle/homeStoryMatcher.js';
import { listTurnMoments } from './turnMomentService.js';

const HOME_LIMIT = 5;
// Rat i mir mojih država uvijek stoje prije ostalih domaćih vijesti (REQ-SW-1423).
const WAR_AND_PEACE = new Set(['war_start', 'war_joined', 'war_exit', 'war_end', 'peace', 'ceasefire', 'ceasefire_end', 'independence_vote', 'uprising']);

const presentStory = ({ key, category, title, body }) => ({ key, category, title, body });

// Konfederaciji pripadaju i vijesti njenih članica, i kada ih ne vodi igrač.
async function loadStateScopes(simulationId, stateIds) {
  const members = await loadConfederationMembers(simulationId);
  return stateIds.map((id) => ({ id, scope: [id, ...(members.get(id) ?? [])] }));
}

async function splitStories(simulationId, turnNumber, stateIds, moments) {
  const edition = await findChronicleEdition(simulationId, turnNumber);
  if (!edition) return null;
  const scopes = [];
  for (const { id, scope } of await loadStateScopes(simulationId, stateIds)) scopes.push({ id, isMine: await buildHomeMatcher(scope) });
  const stories = editionStories(edition);
  const home = stories
    .map((story) => ({ story, stateIds: scopes.filter(({ isMine }) => (story.links ?? []).some(isMine)).map(({ id }) => id) }))
    .filter((entry) => entry.stateIds.length)
    .sort((left, right) => Number(WAR_AND_PEACE.has(right.story.type)) - Number(WAR_AND_PEACE.has(left.story.type)));
  const homeKeys = new Set(home.map(({ story }) => story.key));
  const outside = stories.filter((story) => !homeKeys.has(story.key));
  // Veliki trenuci susjeda ne smiju ispasti zbog jedne vijesti iz svijeta (REQ-SW-1439).
  const nearKeys = new Set(moments.map((moment) => moment.key));
  const near = outside.filter((story) => nearKeys.has(story.key));
  const world = outside.find((story) => !nearKeys.has(story.key));
  return {
    turnNumber, homeTotal: home.length,
    home: limitHome(home, stateIds).map((entry) => ({ ...presentStory(entry.story), links: entry.story.links, stateIds: entry.stateIds })),
    near: near.map(presentStory), world: world ? presentStory(world) : null
  };
}

// Svaka država zadržava svojih prvih pet vijesti, da njena kartica ne ostane prazna zbog druge države.
function limitHome(home, stateIds) {
  const kept = new Set(stateIds.flatMap((id) => home.filter((entry) => entry.stateIds.includes(id)).slice(0, HOME_LIMIT)));
  return home.filter((entry) => kept.has(entry));
}

// Veliki trenutak je dopuna: njegova greška ne smije sakriti račun kase.
async function loadMoments(simulationId, turnNumber, stateIds) {
  try {
    return await listTurnMoments(simulationId, turnNumber, stateIds);
  } catch (error) {
    console.error('Veliki trenuci poteza nisu učitani:', error);
    return [];
  }
}

// Posljednji izvještaj igrača (REQ-SW-1382, REQ-SW-1383); null dok nijedan potez nije obračunat.
async function getTurnReport(simulationId, playerId) {
  const rows = await listPlayerTurnReports(simulationId, playerId);
  if (!rows.length) return null;
  const { turnNumber } = rows[0];
  const [simulation] = await all('SELECT turn_number, current_year, current_month FROM simulations WHERE id = ?;', [simulationId]);
  const stateIds = rows.map((row) => row.stateId);
  const moments = await loadMoments(simulationId, turnNumber, stateIds);
  const isCurrent = Number(simulation.turn_number) === turnNumber;
  return {
    turnNumber, isCurrent, year: isCurrent ? Number(simulation.current_year) : null, month: isCurrent ? Number(simulation.current_month) : null,
    states: rows.map((row) => ({ id: row.stateId, ...row.content })),
    moment: moments[0] ?? null,
    chronicle: await splitStories(simulationId, turnNumber, stateIds, moments)
  };
}

export { getTurnReport };
