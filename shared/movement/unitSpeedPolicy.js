// Brzine jedinica (REQ-SW-348): celija po potezu; potez ima 12 koraka (sedmica). Avijacija nema kopnenu
// brzinu: stoji u bazi i premjesta se naredjenjem "Premjesti u bazu" za 1 potez.
const MOVEMENT_STEPS_PER_TURN = 12;
const DEFAULT_UNIT_SPEED = 6;
const UNIT_SPEEDS = Object.freeze({
  infantry: 6,
  motorized: 12,
  mechanized: 10,
  armored: 10,
  artillery: 8,
  air_defense: 8,
  special: 8
});
const BASE_BOUND_TYPES = Object.freeze(new Set(['aviation', 'helicopter']));

function isBaseBound(unitType) {
  return BASE_BOUND_TYPES.has(unitType);
}

// Bez tipa (ili mjesovita) jedinica se krece kao pjesadija.
function resolveUnitSpeed(unitType) {
  return UNIT_SPEEDS[unitType] ?? DEFAULT_UNIT_SPEED;
}

// Formacija se krece brzinom najsporije jedinice.
function resolveFormationSpeed(unitTypes) {
  const speeds = unitTypes.filter((type) => !isBaseBound(type)).map(resolveUnitSpeed);
  return speeds.length ? Math.min(...speeds) : DEFAULT_UNIT_SPEED;
}

// Indeksi tacaka putanje (bez polazne) do kojih jedinica stize na kraju 1., 2., ... poteza.
function resolveArrivalTurns(pathLength, speed, progress = 0) {
  const steps = Math.max(0, pathLength - 1);
  const marks = [];
  let reached = 0;
  let carried = Number(progress) || 0;
  for (let turn = 1; reached < steps && turn <= 200; turn += 1) {
    carried += speed;
    const advance = Math.floor(carried + 1e-9);
    carried -= advance;
    reached = Math.min(steps, reached + advance);
    marks.push({ turn, index: reached });
  }
  return marks;
}

export {
  BASE_BOUND_TYPES,
  DEFAULT_UNIT_SPEED,
  MOVEMENT_STEPS_PER_TURN,
  UNIT_SPEEDS,
  isBaseBound,
  resolveArrivalTurns,
  resolveFormationSpeed,
  resolveUnitSpeed
};
