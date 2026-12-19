// "Moja drzava" je postojeca stranica drzave (REQ-SW-613): putanja do prve igraceve drzave, prekidac izmedju
// igracevih drzava (npr. konfederacija i republika) i naslov trake bez rijeci "dosije".

function ownedStatePath(simulationId, ownedStates) {
  const firstId = Number(ownedStates?.[0]?.id);
  return Number.isInteger(firstId) && firstId > 0 ? `/simulations/${simulationId}/states/${firstId}` : `/simulations/${simulationId}/states`;
}

function buildOwnedStateLinks(ownedStates, currentStateId, simulationId) {
  return (ownedStates ?? []).map((state) => ({
    id: Number(state.id),
    name: state.name,
    to: `/simulations/${simulationId}/states/${state.id}`,
    isCurrent: Number(state.id) === Number(currentStateId)
  }));
}

// Igrač vidi "Moja država"; članica KF samo pregled budžeta (REQ-SW-651); GM "Država".
// Ime partije je u HUD-u, pa se ovdje ne ponavlja (REQ-SW-956).
function resolveStateEyebrow({ isMine, memberViewer = false }) {
  if (isMine) return 'Moja država';
  if (memberViewer) return 'Pregled budžeta konfederacije';
  return 'Država';
}

export { buildOwnedStateLinks, ownedStatePath, resolveStateEyebrow };
