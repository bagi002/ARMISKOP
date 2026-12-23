// Signal da je radnja igrača promijenila partiju (REQ-SW-1323, Issue #790): okvir igre tada ponovo čita zapis partije,
// pa HUD (novac, promjena do kraja poteza) ne ostaje na stanju s početka poteza.
const SIMULATION_CHANGED_EVENT = 'armiskop:simulation-changed';
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
// Sjedišta, spremnost i prijedlozi ne mijenjaju novac; kraj poteza okvir već osvježava sam (REQ-SW-572).
const IGNORED_PATH = /\/api\/simulations\/\d+\/(?:multiplayer\/|next-turn(?:[/?]|$))/;

function isSimulationChange(method, url) {
  return MUTATING_METHODS.has(String(method ?? 'GET').toUpperCase()) && !IGNORED_PATH.test(url);
}

// action { method, url, status }: šta je potvrđeno (zvuk potpisa i objave rata, REQ-SW-1413).
function announceSimulationChange(simulationId, action = {}) {
  globalThis.dispatchEvent?.(new CustomEvent(SIMULATION_CHANGED_EVENT, { detail: { ...action, simulationId: Number(simulationId) } }));
}

export { SIMULATION_CHANGED_EVENT, announceSimulationChange, isSimulationChange };
