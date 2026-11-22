import {
  addToBoard,
  compareEngineerPriority,
  createJobBoard,
  currentAttraction,
  findBestFactory,
  ownScope,
  removeFromBoard
} from './engineerJobBoard.js';

const JOB_SWITCH_MIN_TURNS = 4;
const JOB_SWITCH_MIN_GAIN = 1.5;
const JOB_SWITCH_CHANCE_PER_GAIN = 0.2;
const JOB_SWITCH_MAX_CHANCE = 0.3;

function resolveSwitchChance(gain) {
  if (!(gain >= JOB_SWITCH_MIN_GAIN)) return 0;
  return Math.min(JOB_SWITCH_MAX_CHANCE, JOB_SWITCH_CHANCE_PER_GAIN * (gain - 1));
}

function isCompatriot(engineer, nationalityId) {
  return nationalityId !== null && nationalityId !== undefined && engineer.nationalityId === nationalityId;
}

// Prinudni gubitak posla: zatvorena fabrika ili grad pod drugom drzavom (ostaje samo inzenjer
// ciju nacionalnost nova drzava ima kao titularnu (REQ-SW-641), koji prelazi da radi za nju). Grad koji ostaje u istoj konfederaciji
// (scopeOf, REQ-SW-512) ne prekida posao; drzava rada postaje drzava fabrike.
function resolveForcedJobLoss(engineers, factoryById, scopeOf = ownScope, nationalityOfState = () => null) {
  return engineers.map((engineer) => {
    if (engineer.factoryId === null) return { ...engineer, lostJob: false };
    const factory = factoryById.get(engineer.factoryId);
    if (!factory) return { ...engineer, factoryId: null, lostJob: true };
    if (factory.stateId === engineer.workStateId) return { ...engineer, lostJob: false };
    if (scopeOf(factory.stateId) === scopeOf(engineer.workStateId) || isCompatriot(engineer, nationalityOfState(factory.stateId))) {
      return { ...engineer, workStateId: factory.stateId, lostJob: false };
    }
    return { ...engineer, factoryId: null, lostJob: true };
  });
}

// Zaposleni postaje trazilac ako je bar 4 poteza u fabrici, postoji bar 1.5 puta privlacnija
// fabrika u podrucju i prodje sansu min(30%, 20% x (G - 1)).
function wantsToSwitch(board, engineer, turnNumber, random, scopeOf) {
  if (turnNumber - engineer.joinedFactoryTurn < JOB_SWITCH_MIN_TURNS) return false;
  const current = currentAttraction(board, engineer);
  const best = findBestFactory(board, engineer, scopeOf(engineer.workStateId), engineer.factoryId);
  if (!best || current <= 0) return false;
  return random() < resolveSwitchChance(best.score / current);
}

// engineers: [{ id, level, skill, graduatedTurn, workStateId, factoryId, joinedFactoryTurn }]
// factories: [{ id, stateId, level, staffingPercent, isOccupied }]; scopeOf: drzava -> podrucje trzista.
// Vraca promene [{ engineerId, fromFactoryId, toFactoryId, toStateId }] posle jednog kruga zaposljavanja.
function runJobMarketRound({ engineers, factories, turnNumber, random, scopeOf = ownScope }) {
  const board = createJobBoard(factories, engineers, scopeOf);
  const state = new Map(engineers.map((engineer) => [engineer.id, { ...engineer }]));
  const seekers = [...state.values()]
    .sort((left, right) => left.id - right.id)
    .filter((engineer) => engineer.factoryId === null || wantsToSwitch(board, engineer, turnNumber, random, scopeOf))
    .sort(compareEngineerPriority);
  const changes = [];
  const move = (engineer, fromFactoryId, factory) => {
    engineer.factoryId = factory.id;
    engineer.workStateId = factory.stateId;
    changes.push({ engineerId: engineer.id, fromFactoryId, toFactoryId: factory.id, toStateId: factory.stateId });
  };

  seekers.forEach((engineer) => {
    const fromFactoryId = engineer.factoryId;
    const scope = scopeOf(engineer.workStateId);
    if (fromFactoryId === null) {
      const best = findBestFactory(board, engineer, scope);
      if (!best) return;
      addToBoard(board, engineer, best.factory.id);
      move(engineer, fromFactoryId, best.factory);
      return;
    }
    const current = currentAttraction(board, engineer);
    const best = findBestFactory(board, engineer, scope, fromFactoryId);
    if (!best || current <= 0 || best.score / current < JOB_SWITCH_MIN_GAIN) return;
    removeFromBoard(board, engineer, fromFactoryId);
    addToBoard(board, engineer, best.factory.id);
    move(engineer, fromFactoryId, best.factory);
  });

  return { changes, engineers: [...state.values()], board };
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
