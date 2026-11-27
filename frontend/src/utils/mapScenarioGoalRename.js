// Bez importa: koristi ga i mapScenarioDraftUi (preimenovanje drzave), pa ne smije zatvoriti krug importa.
// Preimenovana drzava u svim ciljevima i rasponima (cilj ka drzavi i drzava domacin form_state).
function renameInGoalEntry(raw, oldName, newName) {
  const remap = (goals) => (goals ?? []).map((goal) => {
    const params = { ...(goal?.params ?? {}) };
    if (params.stateName === oldName) params.stateName = newName;
    if (params.hostStateName === oldName) params.hostStateName = newName;
    return { ...goal, params };
  });
  if (Array.isArray(raw)) return remap(raw);
  if (!raw || typeof raw !== 'object') return raw;
  return { ...raw, goals: remap(raw.goals), goalSchedule: (raw.goalSchedule ?? []).map((band) => ({ ...band, goals: remap(band.goals) })) };
}

export { renameInGoalEntry };
