// Unapredjenje izrade (REQ-SW-1491): kompanije cija je misija povoljno naoruzanje ulazu u jeftiniju proizvodnju modela.
const MAX_PROCESS_LEVEL = 3;
const PROCESS_COST_STEP = 0.03;

function resolveProcessFactor(processLevel) {
  return 1 - PROCESS_COST_STEP * Math.min(MAX_PROCESS_LEVEL, Math.max(0, Number(processLevel) || 0));
}

// Nasljednik koristi dio iskustva iz izrade prethodnika.
function resolveInheritedProcess(base) {
  return Math.max(0, Number(base?.processLevel ?? 0) - 1);
}

export { MAX_PROCESS_LEVEL, PROCESS_COST_STEP, resolveInheritedProcess, resolveProcessFactor };
