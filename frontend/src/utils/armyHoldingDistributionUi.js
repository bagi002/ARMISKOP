import { fillByEliteTiers } from '../../../shared/weapons/unitElitePolicy.js';

const categoryCountKeyByValue = {
  small_arms: 'smallArmsCount',
  armored_vehicles: 'armoredVehicleCount',
  artillery: 'artilleryCount',
  tanks: 'tankCount',
  pvo: 'pvoCount',
  helicopters: 'helicopterCount',
  aircraft: 'airplaneCount'
};

const holdingDistributionTemplateOptions = [
  {
    value: 'capacity',
    label: 'Po slobodnom mjestu',
    title: 'Samo jedinice koje po formacijskoj tablici imaju mjesta za ovu kategoriju; višak ide u Rezervu.'
  },
  {
    value: 'even',
    label: 'Ravnomerno',
    title: 'Rasporedi količinu sto ravnomernije kroz sve jedinice.'
  },
  {
    value: 'zero',
    label: 'Sve na 0',
    title: 'Postavi sve količine na nulu radi lakšeg ručnog unosa.'
  },
  {
    value: 'balance_category',
    label: 'Izjednači stanje',
    title: 'Prvo dopuni jedinice koje trenutno imaju najmanje naoružanja ove kategorije.'
  },
  {
    value: 'low_points',
    label: 'Dodaj divizijama sa manje poena',
    title: 'Raspodjeli više primeraka jedinicama sa većim manjkom poena u odnosu na najjaču jedinicu.'
  }
];

function normalizeTemplateQuantity(quantity) {
  const parsedQuantity = Number(quantity);
  return Number.isInteger(parsedQuantity) && parsedQuantity > 0 ? parsedQuantity : 0;
}

function resolveUnitCategoryQuantity(group, category) {
  const countKey = categoryCountKeyByValue[category];
  const parsedQuantity = Number(countKey ? group?.[countKey] : 0);
  return Number.isFinite(parsedQuantity) && parsedQuantity >= 0 ? parsedQuantity : 0;
}

function createZeroDistributionPlan(unitGroups) {
  return unitGroups.map((group) => ({ group, quantity: 0 }));
}

function createLowPointsDistributionPlan(quantity, unitGroups) {
  const normalizedQuantity = normalizeTemplateQuantity(quantity);
  const rankedGroups = unitGroups
    .map((group) => {
      const parsedPoints = Number(group.points ?? 0);

      return {
        group,
        points: Number.isFinite(parsedPoints) ? Math.max(0, parsedPoints) : 0
      };
    })
    .sort((left, right) => left.points - right.points || Number(left.group.id) - Number(right.group.id));

  if (rankedGroups.length === 0) {
    return [];
  }

  const highestPoints = rankedGroups[rankedGroups.length - 1].points;
  let weights = rankedGroups.map((item) => highestPoints - item.points);
  let totalWeight = weights.reduce((sum, weight) => sum + weight, 0);

  if (totalWeight <= 0) {
    weights = rankedGroups.map(() => 1);
    totalWeight = rankedGroups.length;
  }

  const allocations = new Map();
  const remainders = [];
  let assignedQuantity = 0;

  rankedGroups.forEach((item, index) => {
    const exactShare = (normalizedQuantity * weights[index]) / totalWeight;
    const assignedShare = Math.floor(exactShare);
    allocations.set(Number(item.group.id), assignedShare);
    assignedQuantity += assignedShare;
    remainders.push({
      groupId: Number(item.group.id),
      points: item.points,
      remainder: exactShare - assignedShare
    });
  });

  remainders.sort(
    (left, right) => right.remainder - left.remainder || left.points - right.points || left.groupId - right.groupId
  );

  for (let index = 0; index < normalizedQuantity - assignedQuantity; index += 1) {
    const groupId = remainders[index].groupId;
    allocations.set(groupId, allocations.get(groupId) + 1);
  }

  return unitGroups.map((group) => ({
    group,
    quantity: allocations.get(Number(group.id)) ?? 0
  }));
}

function createBalancedCategoryPlan(quantity, unitGroups, category) {
  const normalizedQuantity = normalizeTemplateQuantity(quantity);
  const allocations = new Map(unitGroups.map((group) => [Number(group.id), 0]));
  const rankedGroups = [...unitGroups].sort((left, right) => {
    const quantityDifference = resolveUnitCategoryQuantity(left, category) - resolveUnitCategoryQuantity(right, category);
    return quantityDifference || Number(left.id) - Number(right.id);
  });
  let remainingQuantity = normalizedQuantity;

  for (let index = 1; index < rankedGroups.length && remainingQuantity > 0; index += 1) {
    const previousLevel = resolveUnitCategoryQuantity(rankedGroups[index - 1], category);
    const nextLevel = resolveUnitCategoryQuantity(rankedGroups[index], category);
    const levelDifference = nextLevel - previousLevel;
    const requiredQuantity = levelDifference * index;

    if (requiredQuantity <= 0) {
      continue;
    }

    const appliedQuantity = Math.min(remainingQuantity, requiredQuantity);
    const baseShare = Math.floor(appliedQuantity / index);
    let remainder = appliedQuantity % index;

    for (let targetIndex = 0; targetIndex < index; targetIndex += 1) {
      const groupId = Number(rankedGroups[targetIndex].id);
      allocations.set(groupId, allocations.get(groupId) + baseShare + (remainder > 0 ? 1 : 0));
      remainder = Math.max(0, remainder - 1);
    }

    remainingQuantity -= appliedQuantity;
  }

  if (remainingQuantity > 0 && rankedGroups.length > 0) {
    const baseShare = Math.floor(remainingQuantity / rankedGroups.length);
    let remainder = remainingQuantity % rankedGroups.length;

    for (const group of rankedGroups) {
      const groupId = Number(group.id);
      allocations.set(groupId, allocations.get(groupId) + baseShare + (remainder > 0 ? 1 : 0));
      remainder = Math.max(0, remainder - 1);
    }
  }

  return unitGroups.map((group) => ({ group, quantity: allocations.get(Number(group.id)) ?? 0 }));
}

// Slobodno mjesto jedinice za kategoriju po formacijskoj tablici; bez tablice nema ogranicenja (REQ-SW-480).
function resolveUnitCategoryRoom(group, category) {
  if (!Array.isArray(group?.capacity)) return Infinity;
  return Math.max(0, Number(group.capacity.find((row) => row.category === category)?.missing ?? 0));
}

// Isti raspored kao isporuka bez rucne raspodjele: do slobodnog mjesta, prvo najelitnije jedinice
// (REQ-SW-489), u nivou ravnomjerno; ostatak (overflow) u Rezervu.
function createCapacityDistributionPlan(quantity, unitGroups, category) {
  const entries = unitGroups.map((group) => ({ group, room: resolveUnitCategoryRoom(group, category), eliteLevel: group.eliteLevel, quantity: 0 }));
  const overflow = fillByEliteTiers(entries, normalizeTemplateQuantity(quantity));
  return { plan: entries.map(({ group, quantity: assigned }) => ({ group, quantity: assigned })), overflow };
}

export {
  createBalancedCategoryPlan,
  createCapacityDistributionPlan,
  resolveUnitCategoryRoom,
  createLowPointsDistributionPlan,
  createZeroDistributionPlan,
  holdingDistributionTemplateOptions,
  resolveUnitCategoryQuantity
};
