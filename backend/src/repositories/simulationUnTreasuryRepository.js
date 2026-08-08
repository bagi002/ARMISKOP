import { all, run } from '../config/database.js';

// Merodavno stanje UN trezora je budzet UN entiteta u tabeli drzava, jer se iz
// njega placaju kupovine naoruzanja UN vojski. Kolona treasury_budget je samo
// ogledalo te vrednosti i azurira se u istoj transakciji (REQ-SW-042).
async function readUnTreasuryBudget(simulationId, unStateId) {
  const [treasuryRow] = await all(
    `
      SELECT starting_budget
      FROM simulation_states
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, unStateId]
  );

  return Math.max(0, Number(treasuryRow?.starting_budget ?? 0));
}

async function syncUnTreasuryMirror(simulationId, unStateId) {
  await run(
    `
      UPDATE simulation_un_organizations
      SET treasury_budget = (
        SELECT MAX(starting_budget, 0)
        FROM simulation_states
        WHERE simulation_id = ? AND id = ?
      )
      WHERE simulation_id = ?;
    `,
    [simulationId, unStateId, simulationId]
  );
}

async function applyUnTreasuryDelta(simulationId, unStateId, deltaAmount) {
  const normalizedDelta = Number(deltaAmount);

  if (!Number.isFinite(normalizedDelta)) {
    throw new Error('Promena stanja UN trezora mora biti broj.');
  }

  if (normalizedDelta === 0) {
    return;
  }

  const updateResult = await run(
    `
      UPDATE simulation_states
      SET starting_budget = starting_budget + ?
      WHERE simulation_id = ? AND id = ? AND starting_budget + ? >= 0;
    `,
    [normalizedDelta, simulationId, unStateId, normalizedDelta]
  );

  if (Number(updateResult.changes ?? 0) !== 1) {
    throw new Error('UN trezor nema dovoljno sredstava za ovu operaciju.');
  }

  await syncUnTreasuryMirror(simulationId, unStateId);
}

export { applyUnTreasuryDelta, readUnTreasuryBudget, syncUnTreasuryMirror };
