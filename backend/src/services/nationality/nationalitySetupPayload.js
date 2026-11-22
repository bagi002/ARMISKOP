import { describeNationalityStartProblem, normalizeScenarioNationalities } from '../../../../shared/game/scenarioNationalities.js';

// Svako kreiranje partije (REQ-SW-641) nosi katalog, titularne i opcione gradove; bez toga je 400.
function normalizeNationalitySetup(raw, states) {
  const names = states.flatMap((state) => [state.name, ...(state.memberStates ?? []).map((member) => member.name)]);
  if (new Set(names).size !== names.length) throw new Error('Imena drzava moraju biti jedinstvena.');
  const result = normalizeScenarioNationalities(raw, names);
  if (result.error) throw new Error(result.error);
  const problem = describeNationalityStartProblem(result.fields, names);
  if (problem) throw new Error(problem);
  return result.fields;
}

export { normalizeNationalitySetup };
