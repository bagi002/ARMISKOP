import { CAPACITY_RULES, PLANNING_HORIZON_TURNS } from '../companyConstants.js';

const percent = (value) => `${Math.round(Number(value) * 100)}%`;
const sum = (items, fn) => items.reduce((total, item) => total + Number(fn(item) || 0), 0);

// Zaostatak je usko grlo tek kada novi kupac ceka bar BACKLOG_LEAD_TURNS do prve proizvodnje (REQ-SW-202).
const BACKLOG_LEAD_TURNS = 3;
const BACKLOG_TURNS = 2;
// Ugovoreni rad do ovoliko poteza pokriva postojeci kapacitet; visak je posao koji ceka novu liniju (REQ-SW-225).
const COVERED_BASE_TURNS = 2;
const COVERAGE_TURNS = 4;
const MARKET_COVERAGE = Object.freeze({ shortage: 0.5, severe: 0.75 });

// Opterecenje kategorije za sve modele firme koji dele iste linije (REQ-SW-225).
// Model bez slobodnog kapaciteta u horizontu (rok null) je zasicen, a ne bez cekanja.
function summarizeCategoryLoad(snapshot, category) {
  const lines = snapshot.lines.filter((line) => line.category === category && line.state !== 'sold');
  const operatingPoints = sum(lines.filter((line) => ['active', 'idle'].includes(line.state)), (line) => line.capacityPoints);
  const buildingLines = lines.filter((line) => line.state === 'building');
  const buildingPoints = sum(buildingLines, (line) => line.capacityPoints);
  const products = snapshot.products.filter((product) => product.category === category);
  const producible = products.filter((product) => product.canProduce);
  const backlogWork = sum(products, (product) => Number(product.backlogUnits || 0) * Number(product.workPoints || 0));
  const saturated = producible.some((product) => product.leadTimeTurns === null || product.leadTimeTurns === undefined);
  const maxLead = producible.reduce((max, product) => Math.max(max, Number(product.leadTimeTurns ?? PLANNING_HORIZON_TURNS)), 0);
  return {
    categoryPoints: sum(lines, (line) => line.capacityPoints),
    operatingPoints,
    buildingPoints,
    buildingCount: buildingLines.length,
    backlogWork,
    backlogTurns: backlogWork / Math.max(1, operatingPoints + buildingPoints),
    saturated,
    maxLead,
    unmetDemand: sum(products, (product) => product.unmetDemand4),
    market: snapshot.market.categories[category]?.supply ?? null
  };
}

// Udeo novog kapaciteta koji je vec pokriven ugovorenim radom iznad dva poteza postojeceg kapaciteta.
// Nestasica na trzistu pokriva deo i bez sopstvenih ugovora; konkurencija moze prosiriti, pa ne ceo (REQ-SW-226).
function resolveContractCoverage(load, addPoints) {
  const excessWork = Math.max(0, load.backlogWork - (load.operatingPoints + load.buildingPoints) * COVERED_BASE_TURNS);
  const contract = Math.min(1, excessWork / Math.max(1, Number(addPoints) * COVERAGE_TURNS));
  const market = load.market?.severe ? MARKET_COVERAGE.severe : load.market?.shortage ? MARKET_COVERAGE.shortage : 0;
  return Math.max(contract, market);
}

function heaviestProduct(products, weight) {
  return [...products].sort((left, right) => weight(right) - weight(left) || left.id - right.id)[0] ?? null;
}

// Usko grlo kategorije (REQ-SW-202, REQ-SW-225): rasprodatost, zbirni ugovoreni zaostatak uz dug rok,
// neispunjeni upiti kupaca ili planirano opterecenje iznad cilja uz rast traznje ili odbijene upite.
function resolveBottleneck(snapshot, category, products, load, params) {
  // Nestasica cele kategorije je usko grlo odmah, bez cekanja na rasprodatost ili rast narudzbina (REQ-SW-226).
  const market = load.market;
  const producible = products.filter((product) => product.canProduce);
  if (market?.shortage && producible.length > 0) {
    const backlogged = producible.filter((entry) => Number(entry.backlogUnits || 0) > 0);
    const product = backlogged.length > 0
      ? heaviestProduct(backlogged, (entry) => Number(entry.backlogUnits) * Number(entry.workPoints || 0))
      : heaviestProduct(producible, (entry) => Number(entry.price || 0) - Number(entry.unitCost || 0));
    return { product, reason: `nestašica na tržištu: slobodno ${market.deliverableUnits} kom. u ${PLANNING_HORIZON_TURNS} poteza, tražnja ${market.demand4} kom. za 4 poteza` };
  }

  const soldOut = products.find((product) => Number(product.soldOutTurns) >= 3);
  if (soldOut) return { product: soldOut, reason: `${soldOut.name} rasprodat ${soldOut.soldOutTurns} poteza` };

  const waiting = load.saturated || load.maxLead >= BACKLOG_LEAD_TURNS;
  if (load.backlogTurns >= BACKLOG_TURNS && waiting) {
    const product = heaviestProduct(products, (entry) => Number(entry.backlogUnits || 0) * Number(entry.workPoints || 0));
    const suffix = load.saturated ? `; kapacitet pun ${PLANNING_HORIZON_TURNS} poteza` : '';
    if (product) return { product, reason: `ugovoreni zaostatak ${load.backlogTurns.toFixed(1)} poteza rada svih modela${suffix}` };
  }

  const requested = products.find((product) => Number(product.demandBoost) > 0
    && (waiting || Number(product.forecast || 0) + Number(product.demandBoost) > Number(product.unitsPerTurn || 0) * params.targetUtilization));
  if (requested) return { product: requested, reason: `${requested.name}: neispunjena tražnja ${requested.unmetDemand4} kom. iz ${requested.demandSignalCount} signala kupaca` };

  const workLoad = sum(products, (product) => Number(product.forecast || 0) * Number(product.workPoints || 0));
  const utilization = load.categoryPoints > 0 ? workLoad / load.categoryPoints : 0;
  const stats = snapshot.market.categories[category] ?? {};
  // Pun kapacitet guse nove narudzbine; odbijeni upiti zamenjuju rast narudzbina kao dokaz traznje.
  const demandRising = Number(stats.ordersLast4 || 0) > Number(stats.ordersPrev4 || 0) || load.unmetDemand > 0;
  if (utilization < params.targetUtilization || !demandRising) return null;
  const busiest = heaviestProduct(products, (entry) => entry.forecast * entry.workPoints);
  return busiest ? { product: busiest, reason: `opterećenje linija ${percent(utilization)} (cilj ${percent(params.targetUtilization)}) uz rast tražnje` } : null;
}

// Velicina i dozvola prosirenja (REQ-SW-225, REQ-SW-226): dok se linija gradi, nova tek ako ni sa njom zaostatak nije pokriven.
function resolveExpansionScale(load) {
  const severe = load.backlogTurns >= CAPACITY_RULES.severeBacklogTurns || Boolean(load.market?.severe);
  return {
    allowed: load.buildingCount === 0 || (severe && load.buildingCount < CAPACITY_RULES.maxParallelBuilds),
    addShare: severe ? CAPACITY_RULES.severeAddShare : CAPACITY_RULES.addShare
  };
}

export { resolveBottleneck, resolveContractCoverage, resolveExpansionScale, summarizeCategoryLoad };
