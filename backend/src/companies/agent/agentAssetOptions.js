import { CAPACITY_RULES, DORMANCY_RULES } from '../companyConstants.js';

// Imovina firme u opcijama uprave: portfolio, prodaja linija i finansiranje preusmeravanja (REQ-SW-186, REQ-SW-188, REQ-SW-189).

// Proizvodni portfolio: proizvodi koji se jos proizvode (roba sa zalihe i kategorije u zetvi ne trose kvotu).
function countProductionPortfolio(snapshot) {
  const harvested = new Set(snapshot.harvestedCategories ?? []);
  return snapshot.products.filter((product) => !['clearance', 'archived'].includes(product.phase) && product.productionStatus !== 'stopped'
    && !harvested.has(product.category)).length;
}

// Linije kategorija u zetvi (bez posla ili konzervisane) mogu finansirati ulazak u novu kategoriju.
function resolvePivotSalvage(snapshot, shortfall) {
  const harvested = new Set(snapshot.harvestedCategories ?? []);
  const candidates = snapshot.lines.filter((line) => harvested.has(line.category) && ['idle', 'mothballed'].includes(line.state))
    .map((line) => ({ lineId: line.id, salvage: Number(line.investmentValue) * CAPACITY_RULES.salvageShare }))
    .sort((left, right) => right.salvage - left.salvage || left.lineId - right.lineId);
  const available = candidates.reduce((sum, entry) => sum + entry.salvage, 0);
  const chosen = [];
  let covered = 0;
  for (const entry of candidates) {
    if (covered >= shortfall) break;
    chosen.push(entry);
    covered += entry.salvage;
  }
  return { available, lines: shortfall > 0 ? chosen : [], covered: shortfall > 0 ? covered : 0 };
}

// Prodaja konzervisane linije: visak posle 12 poteza, zetva posle 8, u krizi odmah;
// poslednja linija kategorije sa prodajom ili ugovornim radom ostaje i u krizi.
function lineSaleReason(line, { redundant, harvested, inCrisis }) {
  const idle = Number(line.idleTurns);
  if (redundant && idle >= CAPACITY_RULES.idleToMothballTurns + 8) return 'visak kapaciteta u kategoriji';
  if (harvested && idle >= DORMANCY_RULES.harvestSaleIdleTurns) return 'kategorija u zetvi';
  if (inCrisis && (redundant || harvested)) return 'krizni rezim';
  return null;
}

function lineOptions(snapshot) {
  const inCrisis = snapshot.company.status === 'crisis';
  const harvestedCategories = new Set(snapshot.harvestedCategories ?? []);
  return snapshot.lines.filter((line) => line.state === 'mothballed')
    .map((line) => {
      const siblings = snapshot.lines.filter((other) => other.id !== line.id && other.category === line.category && other.state !== 'sold');
      const hasProducts = snapshot.products.some((product) => product.category === line.category && product.phase !== 'clearance');
      return { line, reason: lineSaleReason(line, { redundant: siblings.length > 0 || !hasProducts, harvested: harvestedCategories.has(line.category), inCrisis }) };
    })
    .filter(({ reason }) => reason)
    .map(({ line, reason }) => ({
      optionId: `sell_line:${line.id}`, type: 'SELL_LINE', lineId: line.id, category: line.category,
      salvage: Number(line.investmentValue) * CAPACITY_RULES.salvageShare, recommended: true, utility: 0.05,
      reason: `linija bez posla ${line.idleTurns} poteza, ${reason}`
    }));
}

export { countProductionPortfolio, lineOptions, lineSaleReason, resolvePivotSalvage };
