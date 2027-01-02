import { listUnkeptFactories } from './factoryKeepPolicy.js';
import { xpToKeepLevel } from './industryPlannerMath.js';

// Ko plaća čuvanje nivoa fabrika u konfederaciji (REQ-SW-1550). Red je isti kao u potezu: prvo ministar konfederacije iz
// njene kase Industrija, pa ministar svake članice iz svoje kase, za ono što je ostalo.
const sumOf = (entries, field) => entries.reduce((total, entry) => total + entry[field], 0);

// Fabrike koje jedan ministar sačuva svojim novcem; ministar bez cilja „Čuvanje nivoa“ ne plaća ništa.
function keptBy(factories, { keeps, money }) {
  const needs = listUnkeptFactories(factories, 0);
  const unkeptIds = new Set((keeps ? listUnkeptFactories(factories, money) : needs).map(({ factory }) => factory.id));
  return needs.filter(({ factory }) => !unkeptIds.has(factory.id));
}

// federation: { keeps, money, factories }; members: [{ keeps, money, factories: [{ ..., isEligible }] }], a fabrike su viđene
// očima svog ministra (popusti i usporen pad). Računaju se fabrike koje konfederacija smije da čuva.
function splitConfederationFactoryKeep({ federation, members }) {
  const scope = new Set(federation.factories.map((factory) => factory.id));
  const federal = keptBy(federation.factories, federation);
  const addedXp = new Map(federal.map(({ factory }) => [factory.id, xpToKeepLevel(factory)]));
  let memberCost = 0;
  const missing = [];
  for (const member of members) {
    const factories = member.factories.map((factory) => ({ ...factory, xp: factory.xp + (addedXp.get(factory.id) ?? 0) }));
    const paid = keptBy(factories.filter((factory) => factory.isEligible), member);
    const paidIds = new Set(paid.map(({ factory }) => factory.id));
    memberCost += sumOf(paid.filter(({ factory }) => scope.has(factory.id)), 'cost');
    missing.push(...listUnkeptFactories(factories, 0).filter(({ factory }) => scope.has(factory.id) && !paidIds.has(factory.id)));
  }
  const split = { federal: Math.round(sumOf(federal, 'cost')), members: Math.round(memberCost), missing: Math.round(sumOf(missing, 'cost')) };
  return { total: split.federal + split.members + split.missing, ...split, missingFactories: missing.length, missingJobs: Math.round(sumOf(missing, 'jobs')) };
}

export { splitConfederationFactoryKeep };
