// Prostori spremni za crtanje (REQ-SW-1432): stvarni prostor svake formacije, a dok se provjerava novi raspored (REQ-SW-1377)
// i dijelovi koje brigade tek dobijaju. Karta uz Spisak (isCompact) pokazuje samo prostor izbora.
function buildMapAreas({ territory, highlighted, nameById, plan = null, isCompact = false }) {
  const planned = (plan?.zones ?? []).map(({ center, ...zone }) => ({ ...zone, path2d: new Path2D(zone.path), label: { x: center[0], y: center[1] } }));
  if (!territory) return planned;
  const plannedIds = new Set(planned.map((area) => area.id));
  const chosen = new Set([...territory.areaByUnit].filter(([unitId]) => highlighted.has(unitId)).map(([, areaId]) => areaId));
  const areas = territory.areas.map((area) => ({
    ...area, name: nameById.get(area.id) ?? '', label: plannedIds.has(area.id) ? null : area.label,
    isSelected: plan?.changedIds ? plan.changedIds.includes(area.id) : !plan && (area.isFocused || highlighted.has(area.id) || chosen.has(area.id))
  }));
  return [...(isCompact ? areas.filter((area) => area.isSelected) : areas), ...planned];
}

// Karta vojske pokazuje teritoriju; simboli jedinica dolaze samo uz ono na čemu igrač radi: izbor, pogotke filtera i
// jedinice iz prijedloga. Uključene „Jedinice“ i biranje cilja naređenja pokazuju sve.
function pickShownUnits(nodes, { showAll, highlighted, matched = null, moves = [] }) {
  if (showAll) return nodes;
  const moving = new Set(moves.map((move) => move.memberId));
  return nodes.filter(({ id }) => highlighted.has(id) || matched?.has(id) || moving.has(id));
}

// Država čiju teritoriju drže formacije ne ispisuje svoje ime: na njenom mjestu stoje nazivi formacija, a ime je u oblačiću.
function hideStateLabels(scene, stateIds) {
  const own = new Set([...stateIds].map(String));
  return { ...scene, states: scene.states.map((state) => (own.has(String(state.key)) ? { ...state, label: null } : state)) };
}

// Klik na teritoriju bira formaciju čiji je to prostor; tuđa zemlja i more nemaju prostor.
function resolveAreaAt(territory, target) {
  const cell = target?.cell ?? target?.city?.cell ?? target?.airBase?.cell;
  return cell === undefined || cell === null ? null : territory?.ownerByCell.get(Number(cell)) ?? null;
}

function sizeOfArea(territory, id, cellKm2) {
  const area = territory?.focus?.id === id ? territory.focus : territory?.areas.find((entry) => entry.id === id);
  return area ? area.cells.length * Number(cellKm2) : null;
}

// Poruka uz ručku na granici: šta se može, koliko ko dobija ili zašto ne može dalje.
function describeGrip(borders) {
  if (!borders?.grip) return '';
  if (!borders.isDragging) return 'Prevuci granicu';
  if (borders.limitedName) return `${borders.limitedName} mora zadržati prostor`;
  const gain = [...(borders.plan?.changes ?? [])].sort((left, right) => (right.after - right.before) - (left.after - left.before))[0];
  return gain && gain.after > gain.before ? `${gain.name} +${Math.round(gain.after - gain.before).toLocaleString('sr-RS')} km²` : '';
}

export { buildMapAreas, describeGrip, hideStateLabels, pickShownUnits, resolveAreaAt, sizeOfArea };
