// Infrastruktura nema gornju granicu; rast koci cena poena koja raste sa nivoom i pad svakog poteza.
const INFRASTRUCTURE_DECAY_RATE = 0.02;
const INFRASTRUCTURE_COST_PER_RESIDENT = 0.1;
const INFRASTRUCTURE_MIN_COST_POPULATION = 1000;
const MAX_INFRASTRUCTURE_POINTS_PER_ACTION = 1000;

function clampInfrastructure(level) {
  return Math.max(0, Number(level) || 0);
}

// decayFactor: urbanistički zavod usporava pad (REQ-SW-1721).
function decayInfrastructure(level, decayFactor = 1) {
  return clampInfrastructure(level) * (1 - INFRASTRUCTURE_DECAY_RATE * decayFactor);
}

// Relativna privlacnost za rodjene u odnosu na infrastrukturu 100 (tezina (L/100)^2).
function resolveInfrastructureAttraction(level) {
  const ratio = clampInfrastructure(level) / 100;
  return ratio * ratio;
}

// Zbir cena poena od trenutnog nivoa navise: 0.1 * max(P, 1000) * (1 + L / 100) po poenu.
function resolveInfrastructureInvestmentCost(level, population, points) {
  const count = Math.max(0, Math.floor(Number(points) || 0));
  const start = clampInfrastructure(level);
  const base = INFRASTRUCTURE_COST_PER_RESIDENT * Math.max(INFRASTRUCTURE_MIN_COST_POPULATION, Number(population) || 0);
  const levelSum = count * start + (count * (count - 1)) / 2;
  return base * (count + levelSum / 100);
}

export {
  INFRASTRUCTURE_COST_PER_RESIDENT,
  INFRASTRUCTURE_DECAY_RATE,
  INFRASTRUCTURE_MIN_COST_POPULATION,
  MAX_INFRASTRUCTURE_POINTS_PER_ACTION,
  clampInfrastructure,
  decayInfrastructure,
  resolveInfrastructureAttraction,
  resolveInfrastructureInvestmentCost
};
