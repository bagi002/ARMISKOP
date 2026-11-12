import { run } from '../../config/database.js';

function createEducationStats() {
  const byState = new Map();
  const entry = (stateId) => {
    if (!byState.has(stateId)) {
      byState.set(stateId, { upkeep: 0, graduates: 0, retirements: 0, emigrants: 0, immigrants: 0, bestGraduateLevel: 0, engineers: 0 });
    }
    return byState.get(stateId);
  };
  return {
    byState,
    add(stateId, field, amount = 1) {
      entry(stateId)[field] += amount;
    },
    best(stateId, level) {
      const target = entry(stateId);
      target.bestGraduateLevel = Math.max(target.bestGraduateLevel, level);
    }
  };
}

async function writeEducationStats(simulationId, turnNumber, stats, engineers) {
  engineers.forEach((engineer) => stats.add(engineer.workStateId, 'engineers'));
  for (const [stateId, value] of stats.byState) {
    await run(
      `INSERT OR REPLACE INTO simulation_education_turns (
         simulation_id, turn_number, state_id, upkeep, graduates, retirements, emigrants, immigrants, best_graduate_level, engineers
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        simulationId, turnNumber, stateId, value.upkeep, value.graduates, value.retirements, value.emigrants,
        value.immigrants, value.bestGraduateLevel, value.engineers
      ]
    );
  }
}

export { createEducationStats, writeEducationStats };
