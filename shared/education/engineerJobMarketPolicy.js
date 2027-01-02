import {
  addToBoard,
  createJobBoard,
  currentAttraction,
  findBestPlace,
  ownScope,
  removeFromBoard
} from './engineerJobBoard.js';
import { assignPlace, compareEngineerPriority, leavePlace, placeKeyOf, resolveExcessEngineers } from './workplace/workplaceModel.js';

const JOB_SWITCH_MIN_TURNS = 4;
const JOB_SWITCH_MIN_GAIN = 1.3;
const JOB_SWITCH_CHANCE_PER_GAIN = 0.2;
const JOB_SWITCH_MAX_CHANCE = 0.3;

function resolveSwitchChance(gain) {
  if (!(gain >= JOB_SWITCH_MIN_GAIN)) return 0;
  return Math.min(JOB_SWITCH_MAX_CHANCE, JOB_SWITCH_CHANCE_PER_GAIN * (gain - 1));
}

function isCompatriot(engineer, nationalityId) {
  return nationalityId !== null && nationalityId !== undefined && engineer.nationalityId === nationalityId;
}

// Prinudni gubitak posla: zatvoreno mjesto ili grad pod drugom državom (ostaje samo inženjer čiju nacionalnost nova
// država ima kao titularnu, REQ-SW-641). Grad koji ostaje u istoj konfederaciji (REQ-SW-512) ne prekida posao.
function resolveForcedJobLoss(engineers, placeByKey, scopeOf = ownScope, nationalityOfState = () => null) {
  return engineers.map((engineer) => {
    const key = placeKeyOf(engineer);
    if (key === null) return { ...engineer, lostJob: false };
    const place = placeByKey.get(key);
    if (place && place.stateId === engineer.workStateId) return { ...engineer, lostJob: false };
    if (place && (scopeOf(place.stateId) === scopeOf(engineer.workStateId) || isCompatriot(engineer, nationalityOfState(place.stateId)))) {
      return { ...engineer, workStateId: place.stateId, lostJob: false };
    }
    const result = { ...engineer, lostJob: true };
    leavePlace(result);
    return result;
  });
}

// Zaposleni postaje tražilac ako je bar 4 poteza na mjestu, drugo vrijedi bar 30 % više i prođe šansu.
function wantsToSwitch(board, engineer, turnNumber, random, scopeOf) {
  if (turnNumber - engineer.joinedFactoryTurn < JOB_SWITCH_MIN_TURNS) return false;
  const current = currentAttraction(board, engineer);
  const best = findBestPlace(board, engineer, scopeOf(engineer.workStateId), placeKeyOf(engineer));
  if (!current || !best) return false;
  return random() < resolveSwitchChance(best.score / current.score);
}

// engineers: [{ id, level, skill, preference, graduatedTurn, workStateId, factoryId, workplaceType, workplaceId, joinedFactoryTurn }]
// places: mjesta iz createPlace; scopeOf: država -> područje tržišta.
// Vraća { changes: [{ engineerId, fromKey, toKey, toStateId, offer, gain }], excess: [{ engineerId, fromKey }], engineers, board }.
function runJobMarketRound({ engineers, places, turnNumber, random, scopeOf = ownScope }) {
  const state = new Map(engineers.map((engineer) => [engineer.id, { ...engineer }]));
  const ordered = [...state.values()].sort((left, right) => left.id - right.id);
  const excess = resolveExcessEngineers(places, [...ordered]).map((engineer) => {
    const entry = { engineerId: engineer.id, fromKey: placeKeyOf(engineer) };
    leavePlace(engineer);
    return entry;
  });
  const board = createJobBoard(places, ordered, scopeOf);
  const seekers = ordered
    .filter((engineer) => placeKeyOf(engineer) === null || wantsToSwitch(board, engineer, turnNumber, random, scopeOf))
    .sort(compareEngineerPriority);
  const changes = [];

  seekers.forEach((engineer) => {
    const fromKey = placeKeyOf(engineer);
    const current = fromKey === null ? null : currentAttraction(board, engineer);
    if (fromKey !== null && !current) return;
    const best = findBestPlace(board, engineer, scopeOf(engineer.workStateId), fromKey);
    if (!best) return;
    const gain = current ? best.score / current.score : null;
    if (current && gain < JOB_SWITCH_MIN_GAIN) return;
    if (current) removeFromBoard(board, engineer, fromKey);
    addToBoard(board, engineer, best.place.key);
    assignPlace(engineer, best.place);
    changes.push({ engineerId: engineer.id, fromKey, toKey: best.place.key, toStateId: best.place.stateId, offer: best, gain });
  });

  return { changes, excess, engineers: [...state.values()], board };
}

export {
  JOB_SWITCH_CHANCE_PER_GAIN,
  JOB_SWITCH_MAX_CHANCE,
  JOB_SWITCH_MIN_GAIN,
  JOB_SWITCH_MIN_TURNS,
  resolveForcedJobLoss,
  resolveSwitchChance,
  runJobMarketRound
};
