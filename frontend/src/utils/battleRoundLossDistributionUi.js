const PERCENT_STEP = 10;
const categoryOrder = ['small_arms', 'tanks', 'armored_vehicles', 'artillery', 'helicopters', 'aircraft', 'pvo'];

function sumBy(lines, key) {
  return lines.reduce((total, line) => total + Number(line[key] ?? 0), 0);
}

function groupLossLinesByCategory(lossLines) {
  const groups = new Map();

  for (const line of lossLines) {
    if (!groups.has(line.category)) {
      groups.set(line.category, { category: line.category, label: line.categoryLabel ?? line.category, lines: [] });
    }

    groups.get(line.category).lines.push(line);
  }

  for (const group of groups.values()) {
    group.available = sumBy(group.lines, 'availableQuantity');
    group.proposed = sumBy(group.lines, 'proposedLostQuantity');
  }

  return groups;
}

function listCategoriesInOrder(...groupMaps) {
  const present = new Set(groupMaps.flatMap((groups) => [...groups.keys()]));
  const known = categoryOrder.filter((category) => present.has(category));
  const unknown = [...present].filter((category) => !categoryOrder.includes(category));

  return [...known, ...unknown];
}

// Najveci dozvoljeni procenat: onaj kojim se prvi put dostize sva raspoloziva kolicina kategorije.
function resolveCategoryMaxPercent(group) {
  if (!group || group.proposed === 0) {
    return 100;
  }

  return Math.ceil((group.available * 100) / group.proposed / PERCENT_STEP) * PERCENT_STEP;
}

function resolveCategoryTarget(group, percent) {
  if (!group) {
    return 0;
  }

  return Math.max(0, Math.min(group.available, Math.round((group.proposed * percent) / 100)));
}

function scaleDownProposal(lines, target, proposedTotal) {
  const shares = lines.map((line) => {
    const exact = (line.proposedLostQuantity * target) / proposedTotal;
    return { line, lost: Math.floor(exact), remainder: exact - Math.floor(exact) };
  });
  let missing = target - shares.reduce((total, share) => total + share.lost, 0);

  shares
    .slice()
    .sort((left, right) => right.remainder - left.remainder || right.line.proposedLostQuantity - left.line.proposedLostQuantity)
    .forEach((share) => {
      if (missing > 0) {
        share.lost += 1;
        missing -= 1;
      }
    });

  return new Map(shares.map((share) => [share.line.stackId, share.lost]));
}

function extendProposal(lines, target) {
  const allocation = new Map(lines.map((line) => [line.stackId, line.proposedLostQuantity]));
  let extra = target - sumBy(lines, 'proposedLostQuantity');
  const order = lines
    .slice()
    .sort(
      (left, right) =>
        right.proposedLostQuantity - left.proposedLostQuantity || left.health - right.health || left.stackId - right.stackId
    );

  while (extra > 0) {
    let assigned = false;

    for (const line of order) {
      if (extra > 0 && allocation.get(line.stackId) < line.availableQuantity) {
        allocation.set(line.stackId, allocation.get(line.stackId) + 1);
        extra -= 1;
        assigned = true;
      }
    }

    if (!assigned) {
      break;
    }
  }

  return allocation;
}

// Zbirni gubitak kategorije raspodeljuje se na stackove proporcionalno predlogu algoritma;
// visak iznad predloga ide ravnomerno, prvo stackovima koji su vec imali gubitke.
function distributeCategoryLoss(lines, target) {
  const proposedTotal = sumBy(lines, 'proposedLostQuantity');

  if (target <= proposedTotal) {
    return proposedTotal === 0 ? new Map(lines.map((line) => [line.stackId, 0])) : scaleDownProposal(lines, target, proposedTotal);
  }

  return extendProposal(lines, target);
}

export {
  PERCENT_STEP,
  distributeCategoryLoss,
  groupLossLinesByCategory,
  listCategoriesInOrder,
  resolveCategoryMaxPercent,
  resolveCategoryTarget
};
