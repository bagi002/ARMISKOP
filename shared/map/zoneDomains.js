// Domeni zone odgovornosti (REQ-SW-1246): kopnene, vazdusne (avioni/helikopteri, Issue #672) i samostalne
// PVO formacije (Issue #678) nezavisno pokrivaju teritoriju drzave. Formacija RV i PVO koja ima i avijaciju i
// PVO, a nema kopnenih jedinica (vazduhoplovna divizija sa PVO, REQ-SW-816), nema svoj domen: njena djeca
// ulaze svako u svoj domen, a njena zona je unija zona djece.
const AIR_ZONE_TYPES = new Set(['aviation', 'helicopter', 'air_mixed']);
const ZONE_SPLIT = 'split';

// Formacija iznad bataljona (holding sa nivoom >= 1 ili bez nivoa).
function isZoneFormation(node) {
  if (!node || node.type === 'unit') return false;
  return node.level === null || node.level === undefined || Number(node.level) >= 1;
}

function collectTypedLeafTypes(node, children) {
  const leaves = [];
  const visit = (entry) => {
    const next = children.get(entry.id) ?? [];
    if (!next.length) leaves.push(entry);
    else next.forEach(visit);
  };
  visit(node);
  return leaves.map((leaf) => leaf.unitType).filter(Boolean);
}

function typeDomain(type) {
  if (AIR_ZONE_TYPES.has(type)) return 'air';
  return type === 'air_defense' ? 'air_defense' : 'ground';
}

// 'air', 'air_defense', 'ground' ili ZONE_SPLIT. PVO unutar kopnene formacije ostaje u njenoj zoni; samostalni
// PVO bataljon na vrhu je kopneni (kao i ranije), a u mjesovitoj RV i PVO formaciji pripada PVO domenu.
function resolveZoneDomain(node, children, { insideSplit = false } = {}) {
  const types = collectTypedLeafTypes(node, children);
  const domains = new Set((types.length ? types : [node?.unitType]).map(typeDomain));
  if (domains.has('ground')) return 'ground';
  if (domains.size > 1) return ZONE_SPLIT;
  const [domain] = domains;
  if (domain === 'air_defense' && !insideSplit && !isZoneFormation(node)) return 'ground';
  return domain;
}

function isAirZoneNode(node, children) {
  return resolveZoneDomain(node, children) === 'air';
}

// Korijeni domena: najvisi cvorovi sa jednim domenom; mjesovita RV i PVO formacija se preskace do djece.
function collectDomainRoots(starts, children) {
  const roots = new Map();
  const visit = (node, insideSplit) => {
    const domain = resolveZoneDomain(node, children, { insideSplit });
    if (domain === ZONE_SPLIT) {
      (children.get(node.id) ?? []).forEach((child) => visit(child, true));
      return;
    }
    if (!roots.has(domain)) roots.set(domain, []);
    roots.get(domain).push(node);
  };
  starts.forEach((node) => visit(node, false));
  return roots;
}

export { AIR_ZONE_TYPES, ZONE_SPLIT, collectDomainRoots, isAirZoneNode, isZoneFormation, resolveZoneDomain };
