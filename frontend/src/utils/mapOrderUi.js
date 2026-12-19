// Cilj i ishod naredjenja na mapi (REQ-SW-351, REQ-SW-948).
// Oznaka formacije nema svoju celiju (cell = null), pa se uzima celija kopna ispod misa.
function cellOf(target) {
  return target?.cell ?? target?.city?.cell ?? target?.unit?.cell ?? target?.groundCell ?? undefined;
}

// Napad na jedinicu je prati; formacija na mapi nema polozaj, pa se napada celija na koju je kliknuto.
function buildAttackUnitPayload(target) {
  const hasCell = target.unit?.cell !== null && target.unit?.cell !== undefined;
  return hasCell || cellOf(target) === undefined
    ? { type: 'attack', targetGroupId: target.unitId }
    : { type: 'attack', targetCell: cellOf(target) };
}

const SKIP_LABELS = Object.freeze({
  reserve: 'u rezervnom sastavu (ide samo uz "Kreni" i "Garnizon")',
  air: 'avijacija (premješta se u bazu)',
  forced: 'u prinudnom povlačenju',
  noPath: 'bez puta do cilja'
});

// Jedinice koje nisu dobile naredjenje, sabrane preko svih izabranih grupa.
function describeSkippedUnits(results) {
  const parts = Object.entries(SKIP_LABELS).map(([key, label]) => {
    const count = results.reduce((sum, entry) => sum + (Number(entry?.[key]) || 0), 0);
    return count ? `${count} ${label}` : null;
  }).filter(Boolean);
  return parts.length ? `Nisu krenule: ${parts.join(', ')}.` : '';
}

// Gradovi u koje ide rezervni sastav uz naredjenje igraca (REQ-SW-949).
function describeReserveCities(results) {
  const counts = new Map();
  results.flatMap((entry) => entry?.reserveCities ?? []).forEach(({ city, count }) => counts.set(city, (counts.get(city) ?? 0) + count));
  const parts = [...counts].map(([city, count]) => `${city} (${count})`);
  return parts.length ? `Rezervni sastav ide duplo sporije u svoj grad najbliži cilju: ${parts.join(', ')}.` : '';
}

// Holding je "samo rezervni sastav" kada su mu sve jedinice u sastavu, i kada sam nije oznacen (REQ-SW-949).
function isReserveNode(nodes, node) {
  if (node.type === 'unit') return node.zone === 'formation';
  const children = nodes.filter((entry) => entry.parentId === node.id);
  return children.length ? children.every((child) => isReserveNode(nodes, child)) : node.zone === 'formation';
}

// Grupe koje primaju naredjenje: bez onih ispod druge izabrane grupe. Rezervni sastav uz aktivne grupe
// ide samo na "Kreni", "Garnizon" i "Premjesti u bazu"; ostala naredjenja za njega ne vaze.
const RESERVE_FOLLOW_TYPES = new Set(['move', 'garrison', 'rebase']);

function resolveOrderRoots({ nodes, nodeById, selectedIds, commandable, type }) {
  const reserve = new Set(commandable.filter((node) => isReserveNode(nodes, node)).map((node) => node.id));
  const keepsReserve = reserve.size === commandable.length || RESERVE_FOLLOW_TYPES.has(type);
  return commandable.filter((node) => keepsReserve || !reserve.has(node.id)).filter((node) => {
    for (let parent = nodeById.get(node.parentId); parent; parent = nodeById.get(parent.parentId)) if (selectedIds.has(parent.id)) return false;
    return true;
  });
}

// Greska jedne grupe ne prekida naredjenje ostalima; vraca zadnje jedinice mape, izostavljene i greske.
async function runForGroups(groups, work) {
  let units = null;
  const skipped = [];
  const errors = [];
  for (const node of groups) {
    try {
      const response = await work(node);
      units = response?.units ?? units;
      skipped.push(response?.skipped);
    } catch (error) {
      errors.push(groups.length > 1 ? `${node.name}: ${error.message}` : error.message);
    }
  }
  return { units, notice: [describeReserveCities(skipped), describeSkippedUnits(skipped)].filter(Boolean).join(' '), error: [...new Set(errors)].join(' ') };
}

export { buildAttackUnitPayload, cellOf, describeReserveCities, describeSkippedUnits, isReserveNode, resolveOrderRoots, runForGroups };
