import { WEAPON_CATEGORY_ORDER } from '../weapons/unitFormationPolicy.js';
import { resolveEffectiveGoals } from './generalGoals.js';
import { THREAT_RADIUS_KM, sumStrengthNear } from './generalGeometry.js';
import { buildGoalSectors } from './generalSectorPlanner.js';
import { pricePerPoint, resolveFormationGaps } from './generalProcurementPlanner.js';

// Zahtjev generala za budzet po potezu (REQ-SW-399, REQ-SW-548): obavezno, popuna i rast.
const GROWTH_SUPERIORITY = 1.5;
const DEFENSE_GROWTH_FACTOR = 1.2;

function growthFactorFor(sector) {
  if (sector.mode === 'attack') return GROWTH_SUPERIORITY;
  if (sector.mode === 'defend') return DEFENSE_GROWTH_FACTOR;
  return 0;
}

function roundMoney(value) {
  return Math.round(Math.max(0, value) * 100) / 100;
}

function averagePricePerPoint(offers) {
  const values = Object.values(offers).map(pricePerPoint).filter((value) => value !== null && Number.isFinite(value));
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function resolveFillCost(army) {
  const gaps = resolveFormationGaps(army);
  // Bez ponude na marketu cijena se procjenjuje referentnom cijenom kategorije (army.referencePrices), ako postoji.
  const lines = WEAPON_CATEGORY_ORDER.filter((category) => gaps[category] > 0).map((category) => {
    const unitPrice = army.offers[category]?.price ?? army.referencePrices?.[category] ?? null;
    return { category, missing: gaps[category], unitPrice, cost: unitPrice ? gaps[category] * unitPrice : 0 };
  });
  return { total: lines.reduce((sum, line) => sum + line.cost, 0), lines };
}

function resolveGrowthCost(army, world) {
  const { sectors } = buildGoalSectors(world, resolveEffectiveGoals(world.goals));
  // Rezervni sastav ne ide u bitke, pa ne ulazi u prisutnu snagu sektora (REQ-SW-496).
  const own = world.armyUnits.filter((unit) => unit.cell !== null && unit.zone === 'active');
  const ppp = averagePricePerPoint(army.offers);
  const lines = sectors.filter((sector) => growthFactorFor(sector) > 0).map((sector) => {
    const factor = growthFactorFor(sector);
    const missingPoints = Math.max(0, sector.threat * factor - sumStrengthNear(world, own, sector.center, THREAT_RADIUS_KM));
    return { label: sector.label, missingPoints: Math.round(missingPoints), cost: missingPoints * ppp };
  }).filter((line) => line.missingPoints > 0);
  return { total: lines.reduce((sum, line) => sum + line.cost, 0), lines, pricePerPoint: ppp };
}

// obligations: { salary, upkeep, installments } za sledeci obracun vojske.
function buildBudgetRequest(army, world, obligations) {
  const mandatory = Number(obligations?.salary ?? 0) + Number(obligations?.upkeep ?? 0) + Number(obligations?.installments ?? 0);
  const fill = resolveFillCost(army);
  const growth = resolveGrowthCost(army, world);
  return {
    mandatory: roundMoney(mandatory),
    mandatoryParts: {
      salaries: roundMoney(obligations?.salary ?? 0),
      upkeep: roundMoney(obligations?.upkeep ?? 0),
      installments: roundMoney(obligations?.installments ?? 0)
    },
    fill: roundMoney(fill.total),
    fillLines: fill.lines.map((line) => ({ ...line, cost: roundMoney(line.cost) })),
    growth: roundMoney(growth.total),
    growthLines: growth.lines.map((line) => ({ ...line, cost: roundMoney(line.cost) })),
    pricePerPoint: roundMoney(growth.pricePerPoint),
    total: roundMoney(mandatory + fill.total + growth.total)
  };
}

export { buildBudgetRequest };
