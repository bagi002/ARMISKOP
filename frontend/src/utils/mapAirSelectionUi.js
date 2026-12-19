// Sastav izbora na mapi po avijaciji (REQ-SW-540, REQ-SW-1000): formacija (holding) nema svoj tip,
// pa se gleda po njenim jedinicama na mapi. 'air' = samo avijacija/helikopteri, 'mixed' = i kopnene,
// 'ground' = bez avijacije. Kao i server, broje se samo jedinice koje su na mapi.
const isOnMap = (node) => node.cell !== null && node.cell !== undefined;

function resolveAirComposition(nodes, node) {
  if (node.type === 'unit') return node.isBaseBound ? 'air' : 'ground';
  const units = [];
  const visit = (parentId) => nodes.filter((entry) => entry.parentId === parentId).forEach((child) => {
    if (child.type !== 'unit') visit(child.id); else if (isOnMap(child)) units.push(child);
  });
  visit(node.id);
  const air = units.filter((unit) => unit.isBaseBound).length;
  if (!air) return 'ground';
  return air === units.length ? 'air' : 'mixed';
}

// isAirOnly: sve izabrano je avijacija (meni "Rebaziraj ovdje" bez "Kreni ovdje");
// hasAir: bar dio izbora je avijacija (mjesovita formacija dobija i "Rebaziraj avijaciju ovdje").
function summarizeAirSelection(nodes, commandable) {
  const kinds = commandable.map((node) => resolveAirComposition(nodes, node));
  return {
    isAirOnly: kinds.length > 0 && kinds.every((kind) => kind === 'air'),
    hasAir: kinds.some((kind) => kind !== 'ground')
  };
}

export { resolveAirComposition, summarizeAirSelection };
