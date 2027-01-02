import { TECHNOLOGY_BRANCHES } from './technologyPolicy.js';

// Izvještaj započet prije ove dopune nema polazne nivoe, pa nema ni promjena.
function listTechnologyChanges(before, after) {
  if (!before) return [];
  return TECHNOLOGY_BRANCHES.map(({ key, label }) => ({ key, label, before: before[key] ?? 0, after: after[key] ?? 0 }))
    .filter((entry) => entry.before !== entry.after);
}

export { listTechnologyChanges };
