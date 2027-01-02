// Računarstvo (#1180) množi prihod razvojnih kompanija. context.computingFactors: Map(stateId -> množilac).
function resolveComputingIncomeMultiplier(stateId, context) {
  return context?.computingFactors?.get(Number(stateId)) ?? 1;
}

export { resolveComputingIncomeMultiplier };
