// Domeni zone odgovornosti (REQ-SW-1246): kopnene, vazdusne (avioni/helikopteri, Issue #672) i samostalne
// PVO formacije i bataljoni (Issue #678, REQ-SW-1497) nezavisno pokrivaju teritoriju drzave. Formacija RV i PVO
// koja ima i avijaciju i PVO, a nema kopnenih jedinica (vazduhoplovna divizija sa PVO, REQ-SW-816), nema svoj
// domen: njena djeca ulaze svako u svoj domen, a njena zona je unija zona djece.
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

// 'air', 'air_defense', 'ground' ili ZONE_SPLIT. PVO unutar kopnene formacije ostaje u njenoj zoni.
function resolveZoneDomain(node, children) {
  const types = collectTypedLeafTypes(node, children);
  const domains = new Set((types.length ? types : [node?.unitType]).map(typeDomain));
  if (domains.has('ground')) return 'ground';
  return domains.size > 1 ? ZONE_SPLIT : [...domains][0];
}

function isAirZoneNode(node, children) {
  return resolveZoneDomain(node, children) === 'air';
}

// Korijeni domena: najvisi cvorovi sa jednim domenom; mjesovita RV i PVO formacija se preskace do djece.
function collectDomainRoots(starts, children) {
  const roots = new Map();
  const visit = (node) => {
    const domain = resolveZoneDomain(node, children);
    if (domain === ZONE_SPLIT) {
      (children.get(node.id) ?? []).forEach(visit);
      return;
    }
    if (!roots.has(domain)) roots.set(domain, []);
    roots.get(domain).push(node);
  };
  starts.forEach(visit);
  return roots;
}

// Ko dijeli prostor na jednom nivou. Kopneni bataljon pored brigada nema svoj dio (Issue #665). U avijaciji i PVO ga ima
// i jedinica bez formacije (REQ-SW-1497): te jedinice stoje po gradovima i bazama, pa ih je malo u brigadama i pukovima.
function listZoneMembers(members, domain) {
  const formations = domain === 'ground' ? members.filter(isZoneFormation) : [];
  return formations.length ? formations : members;
}

const holdsLoneZone = (node, domain = typeDomain(node?.unitType)) => node?.type === 'unit' && (domain === 'air' || domain === 'air_defense');

export { AIR_ZONE_TYPES, ZONE_SPLIT, collectDomainRoots, holdsLoneZone, isAirZoneNode, isZoneFormation, listZoneMembers, resolveZoneDomain };
