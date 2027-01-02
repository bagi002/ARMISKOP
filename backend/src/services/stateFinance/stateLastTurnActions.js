import { all } from '../../config/database.js';
import { resolveStateExpenseLabel } from '../../../../shared/economy/stateExpensePolicy.js';
import { listArmyTurnExpenses } from '../../repositories/armyBudget/armyBudgetPotRepository.js';

// Detalji rashoda zatvorenog poteza (REQ-SW-660): gradovi, fabrike, vojske, nabavka, AI ulaganja.

async function listFactoryInvestActions(simulationId, stateId, turnNumber) {
  const rows = await all(
    `SELECT i.factory_id, i.amount, f.name AS factory_name, c.id AS city_id, c.name AS city_name
     FROM simulation_factory_investments i
     INNER JOIN simulation_factories f ON f.id = i.factory_id
     INNER JOIN simulation_cities c ON c.id = f.city_id
     WHERE i.simulation_id = ? AND i.turn_number = ? AND c.state_id = ?
     ORDER BY i.amount DESC, i.id ASC;`,
    [simulationId, turnNumber, stateId]
  );
  return rows.map((row) => ({
    key: `factory-${row.factory_id}`,
    kind: 'factory_invest',
    category: 'factory_investment',
    label: `Fabrika ${row.factory_name} (${row.city_name})`,
    cityId: Number(row.city_id),
    cityName: row.city_name,
    amount: Number(row.amount) || 0
  }));
}

async function listArmyExpenseActions(stateId, turnNumber) {
  const rows = await listArmyTurnExpenses(stateId, turnNumber);
  if (!rows.length) return [];
  const armyIds = [...new Set(rows.map((row) => row.armyId))];
  const placeholders = armyIds.map(() => '?').join(', ');
  const names = await all(`SELECT id, name FROM simulation_armies WHERE id IN (${placeholders});`, armyIds);
  const nameById = new Map(names.map((row) => [Number(row.id), row.name]));
  return rows
    .filter((row) => row.amount > 0)
    .map((row) => ({
      key: `army-${row.armyId}-${row.category}`,
      kind: 'army_expense',
      category: row.category,
      label: `${nameById.get(row.armyId) ?? `Vojska #${row.armyId}`}: ${resolveStateExpenseLabel(row.category)}`,
      armyId: row.armyId,
      armyName: nameById.get(row.armyId) ?? null,
      amount: row.amount
    }))
    .sort((left, right) => right.amount - left.amount);
}

async function listProcurementActions(simulationId, stateId, turnNumber) {
  const rows = await all(
    `SELECT p.amount, p.note, p.contract_id, a.id AS army_id, a.name AS army_name, prod.name AS product_name
     FROM simulation_procurement_payments p
     INNER JOIN simulation_procurement_contracts c ON c.id = p.contract_id
     LEFT JOIN simulation_armies a ON a.id = c.army_id
     LEFT JOIN simulation_company_products prod ON prod.id = c.product_id
     WHERE c.simulation_id = ? AND c.state_id = ? AND p.turn = ? AND p.amount > 0
     ORDER BY p.amount DESC, p.contract_id ASC;`,
    [simulationId, stateId, turnNumber]
  );
  return rows.map((row) => ({
    key: `proc-${row.contract_id}-${row.note ?? ''}`,
    kind: 'procurement',
    category: 'weapon_procurement',
    label: row.army_name
      ? `Nabavka za ${row.army_name}${row.product_name ? ` (${row.product_name})` : ''}`
      : (row.note || row.product_name || 'Nabavka naoružanja'),
    armyId: row.army_id == null ? null : Number(row.army_id),
    armyName: row.army_name ?? null,
    amount: Number(row.amount) || 0
  }));
}

async function listMandateActions(simulationId, stateId, turnNumber) {
  const rows = await all(
    `SELECT post, option_key, actions_json FROM simulation_mandate_reports
     WHERE simulation_id = ? AND state_id = ? AND turn_number = ?;`,
    [simulationId, stateId, turnNumber]
  );
  const cityIds = new Set();
  const parsedRows = rows.map((row) => {
    let parsed = [];
    try {
      parsed = JSON.parse(row.actions_json ?? '[]');
    } catch {
      parsed = [];
    }
    parsed.forEach((action) => {
      if (action.cityId != null) cityIds.add(Number(action.cityId));
    });
    return { row, parsed };
  });
  const cityNames = new Map();
  if (cityIds.size) {
    const ids = [...cityIds];
    const cities = await all(
      `SELECT id, name FROM simulation_cities WHERE id IN (${ids.map(() => '?').join(', ')});`,
      ids
    );
    cities.forEach((city) => cityNames.set(Number(city.id), city.name));
  }
  const actions = [];
  parsedRows.forEach(({ row, parsed }) => {
    parsed.forEach((action, index) => {
      const amount = Number(action.cost) || 0;
      if (amount <= 0) return;
      const cityId = action.cityId == null ? null : Number(action.cityId);
      const cityName = action.cityName ?? (cityId != null ? cityNames.get(cityId) ?? `grad #${cityId}` : null);
      const target = action.factoryName || action.universityName || action.centerName || cityName;
      const verb = String(action.type).startsWith('build') ? 'Izgradnja' : 'Ulaganje';
      actions.push({
        key: `mandate-${row.option_key}-${action.cityId ?? action.factoryId ?? index}`,
        kind: 'mandate',
        category: String(action.type).endsWith('_center')
          ? 'science_center_investment'
          : String(action.type).endsWith('_development')
            ? 'development_company_investment'
            : row.option_key?.startsWith('industry')
              ? 'factory_investment'
              : row.option_key?.startsWith('education')
                ? 'university_investment'
                : 'infrastructure_investment',
        label: target ? `${verb}: ${target}` : (action.goalLabel || action.text || row.option_key),
        cityId,
        cityName,
        amount
      });
    });
  });
  return actions;
}

function mergeUnique(actions) {
  const seen = new Set();
  return actions.filter((action) => {
    if (seen.has(action.key)) return false;
    seen.add(action.key);
    return true;
  });
}

async function buildLastTurnActions(simulationId, stateId, turnNumber) {
  if (!Number.isInteger(turnNumber) || turnNumber < 0) return [];
  const [factories, armies, procurement, mandates] = await Promise.all([
    listFactoryInvestActions(simulationId, stateId, turnNumber),
    listArmyExpenseActions(stateId, turnNumber),
    listProcurementActions(simulationId, stateId, turnNumber),
    listMandateActions(simulationId, stateId, turnNumber)
  ]);
  return mergeUnique([...mandates, ...factories, ...armies, ...procurement])
    .sort((left, right) => right.amount - left.amount || left.label.localeCompare(right.label));
}

export { buildLastTurnActions };
