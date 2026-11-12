const FACTORY_ATTRACTION_PER_LEVEL = 10;
const FACTORY_ATTRACTION_PER_STAFFING = 0.1;

// Osnova privlacnosti fabrike: nivo odlucuje, popunjenost radnicima razbija nereseno.
function resolveFactoryAttractionBase(factory) {
  const staffing = Math.max(0, Math.min(100, Number(factory.staffingPercent) || 0));
  return FACTORY_ATTRACTION_PER_LEVEL * Math.max(1, Number(factory.level) || 1) + FACTORY_ATTRACTION_PER_STAFFING * staffing;
}

// Stanje rasporeda: broj inzenjera po fabrici i po fabrici i vestini. Okupirane fabrike se ne nude.
function createJobBoard(factories, engineers) {
  const factoryById = new Map(factories.map((factory) => [factory.id, factory]));
  const openByState = new Map();
  factories.forEach((factory) => {
    if (factory.isOccupied) return;
    if (!openByState.has(factory.stateId)) openByState.set(factory.stateId, []);
    openByState.get(factory.stateId).push(factory);
  });
  openByState.forEach((list) => list.sort((left, right) => left.id - right.id));
  const board = { factoryById, openByState, counts: new Map(), skillCounts: new Map() };
  engineers.forEach((engineer) => {
    if (engineer.factoryId !== null && factoryById.has(engineer.factoryId)) addToBoard(board, engineer, engineer.factoryId);
  });
  return board;
}

function skillKey(factoryId, skill) {
  return `${factoryId}:${skill}`;
}

function addToBoard(board, engineer, factoryId) {
  board.counts.set(factoryId, (board.counts.get(factoryId) ?? 0) + 1);
  const key = skillKey(factoryId, engineer.skill);
  board.skillCounts.set(key, (board.skillCounts.get(key) ?? 0) + 1);
}

function removeFromBoard(board, engineer, factoryId) {
  board.counts.set(factoryId, Math.max(0, (board.counts.get(factoryId) ?? 0) - 1));
  const key = skillKey(factoryId, engineer.skill);
  board.skillCounts.set(key, Math.max(0, (board.skillCounts.get(key) ?? 0) - 1));
}

// P(e, f) = B(f) / (1 + n(f) + n_s(f)); inzenjer koji vec radi u fabrici ne racuna sebe.
function resolveAttraction(board, engineer, factory) {
  const self = engineer.factoryId === factory.id ? 1 : 0;
  const others = (board.counts.get(factory.id) ?? 0) - self;
  const sameSkill = (board.skillCounts.get(skillKey(factory.id, engineer.skill)) ?? 0) - self;
  return resolveFactoryAttractionBase(factory) / (1 + others + sameSkill);
}

// Najprivlacnija otvorena fabrika drzave za inzenjera (pri jednakom P manji ID fabrike).
function findBestFactory(board, engineer, stateId, excludeFactoryId = null) {
  let best = null;
  (board.openByState.get(stateId) ?? []).forEach((factory) => {
    if (factory.id === excludeFactoryId) return;
    const score = resolveAttraction(board, engineer, factory);
    if (!best || score > best.score) best = { factory, score };
  });
  return best;
}

function currentAttraction(board, engineer) {
  const factory = engineer.factoryId === null ? null : board.factoryById.get(engineer.factoryId);
  return factory ? resolveAttraction(board, engineer, factory) : 0;
}

// Redosled biranja: visi nivo, zatim duzi staz (raniji potez diplome), zatim ID.
function compareEngineerPriority(left, right) {
  return right.level - left.level || left.graduatedTurn - right.graduatedTurn || left.id - right.id;
}

export {
  FACTORY_ATTRACTION_PER_LEVEL,
  FACTORY_ATTRACTION_PER_STAFFING,
  addToBoard,
  compareEngineerPriority,
  createJobBoard,
  currentAttraction,
  findBestFactory,
  removeFromBoard,
  resolveAttraction,
  resolveFactoryAttractionBase
};
