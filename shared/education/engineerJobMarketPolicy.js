import {
  addToBoard,
  compareEngineerPriority,
  createJobBoard,
  currentAttraction,
  findBestFactory,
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

// Prinudni gubitak posla: zatvorena fabrika ili grad pod drugom drzavom (ostaje samo inzenjer
// nacionalnosti nove drzave, koji prelazi da radi za nju). Vraca nove vrednosti po inzenjeru.
function resolveForcedJobLoss(engineers, factoryById) {
  return engineers.map((engineer) => {
    if (engineer.factoryId === null) return { ...engineer, lostJob: false };
    const factory = factoryById.get(engineer.factoryId);
    if (!factory) return { ...engineer, factoryId: null, lostJob: true };
    if (factory.stateId === engineer.workStateId) return { ...engineer, lostJob: false };
    if (factory.stateId === engineer.nationalityStateId) return { ...engineer, workStateId: factory.stateId, lostJob: false };
    return { ...engineer, factoryId: null, lostJob: true };
  });
}

// Zaposleni postaje trazilac ako je bar 4 poteza u fabrici, postoji bar 1.5 puta privlacnija
// fabrika u drzavi i prodje sansu min(30%, 20% x (G - 1)).
function wantsToSwitch(board, engineer, turnNumber, random) {
  if (turnNumber - engineer.joinedFactoryTurn < JOB_SWITCH_MIN_TURNS) return false;
  const current = currentAttraction(board, engineer);
  const best = findBestFactory(board, engineer, engineer.workStateId, engineer.factoryId);
  if (!best || current <= 0) return false;
  return random() < resolveSwitchChance(best.score / current);
}

// engineers: [{ id, level, skill, graduatedTurn, workStateId, factoryId, joinedFactoryTurn }]
// factories: [{ id, stateId, level, staffingPercent, isOccupied }]
// Vraca promene [{ engineerId, fromFactoryId, toFactoryId }] posle jednog kruga zaposljavanja.
function runJobMarketRound({ engineers, factories, turnNumber, random }) {
  const board = createJobBoard(factories, engineers);
  const state = new Map(engineers.map((engineer) => [engineer.id, { ...engineer }]));
  const seekers = [...state.values()]
    .sort((left, right) => left.id - right.id)
    .filter((engineer) => engineer.factoryId === null || wantsToSwitch(board, engineer, turnNumber, random))
    .sort(compareEngineerPriority);
  const changes = [];

  seekers.forEach((engineer) => {
    const fromFactoryId = engineer.factoryId;
    if (fromFactoryId === null) {
      const best = findBestFactory(board, engineer, engineer.workStateId);
      if (!best) return;
      addToBoard(board, engineer, best.factory.id);
      engineer.factoryId = best.factory.id;
      changes.push({ engineerId: engineer.id, fromFactoryId, toFactoryId: best.factory.id });
      return;
    }
    const current = currentAttraction(board, engineer);
    const best = findBestFactory(board, engineer, engineer.workStateId, fromFactoryId);
    if (!best || current <= 0 || best.score / current < JOB_SWITCH_MIN_GAIN) return;
    removeFromBoard(board, engineer, fromFactoryId);
    addToBoard(board, engineer, best.factory.id);
    engineer.factoryId = best.factory.id;
    changes.push({ engineerId: engineer.id, fromFactoryId, toFactoryId: best.factory.id });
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
