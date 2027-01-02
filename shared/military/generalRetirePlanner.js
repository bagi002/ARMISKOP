import { resolveFormationNeeds } from './generalProcurementPlanner.js';

// Povlacenje naoruzanja (REQ-SW-395, REQ-SW-450, REQ-SW-726); bez prodaje. army.stacks[]: { id, groupId, category,
// name, quantity, condition, inTransit, inReserve, unitPoints }; army.offers: najbolja ponuda po kategoriji
// ({ name, points } po komadu).
function engagedGroups(army) {
  return new Set(army.groups.filter((group) => group.engagedBattleId).map((group) => group.id));
}

function planWornOut(army, params, engaged) {
  const threshold = params.minConditionPercent / 100;
  return army.stacks
    .filter((stack) => !engaged.has(stack.groupId) && !stack.inTransit && stack.condition < threshold && stack.quantity > 0)
    .map((stack) => ({
      stackId: stack.id, groupId: stack.groupId, quantity: stack.quantity, name: stack.name, category: stack.category,
      reason: `${stack.name}: stanje ${Math.floor(stack.condition * 100)}% < ${params.minConditionPercent}%`
    }));
}

function bestOffer(offers) {
  const list = Object.values(offers ?? {});
  if (!list.length) return null;
  return list.reduce((left, right) => (right.points > left.points ? right : left));
}

// Zastarjelo: komad ima manje od obsoletePercent% poena najbolje ponude iste kategorije. Povlaci se samo iz
// zone Rezerve vojske (podrazumevana grupa i podstablo) i samo visak iznad potrebe jedinica.
function planObsolete(army, params, takenIds) {
  if (!params.retireObsolete || !bestOffer(army.offers) || army.reserveGroupId === null) return [];
  const needs = resolveFormationNeeds(army);
  const actions = [];
  Object.entries(army.offers).forEach(([category, offer]) => {
    let surplus = (army.reserveCounts[category] ?? 0) - (needs[category] ?? 0);
    const limit = offer.points * params.obsoletePercent / 100;
    army.stacks
      .filter((stack) => stack.category === category && stack.inReserve && !stack.inTransit
        && !takenIds.has(stack.id) && stack.quantity > 0 && stack.unitPoints < limit)
      .sort((left, right) => left.unitPoints - right.unitPoints)
      .forEach((stack) => {
        const quantity = Math.min(stack.quantity, surplus);
        if (quantity <= 0) return;
        surplus -= quantity;
        actions.push({
          stackId: stack.id, groupId: stack.groupId, quantity, name: stack.name, category,
          reason: `${stack.name} x${quantity}: zastarjelo (${Math.round(stack.unitPoints)} poena < ${params.obsoletePercent}% od ${offer.name}), višak u Rezervi`
        });
      });
  });
  return actions;
}

function obsoleteSkipNote(army, params) {
  if (!params.retireObsolete) return 'povlačenje zastarjelog iz Rezerve je isključeno';
  if (army.reserveGroupId === null) return 'vojska nema grupu Rezerva';
  const best = bestOffer(army.offers);
  if (!best) return 'nema ponude na marketu za poređenje zastarjelosti';
  const label = `${best.name} ${Math.round(best.points)} poena`;
  const inReserve = (army.stacks ?? []).some((stack) => stack.inReserve && !stack.inTransit && stack.quantity > 0);
  if (!inReserve) return `u Rezervi nema naoružanja (najbolja ponuda ${label})`;
  return `zastarjelog u Rezervi nema (najbolja ponuda ${label})`;
}

function planRetire(army, params) {
  const worn = planWornOut(army, params, engagedGroups(army));
  const obsolete = planObsolete(army, params, new Set(worn.map((action) => action.stackId)));
  const actions = [...worn, ...obsolete];
  if (actions.length) return { actions, skipped: [] };
  return {
    actions: [],
    skipped: [`Nema naoružanja ispod ${params.minConditionPercent}% stanja; ${obsoleteSkipNote(army, params)}.`]
  };
}

export { planObsolete, planRetire };
