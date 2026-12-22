function formatMapKm2(value) {
  return `${Math.round(Number(value) || 0).toLocaleString('sr-RS')} km²`;
}

// Status zeljenih suseda; null dok raspored za trenutno stanje nije izracunat.
function resolveWishStatus(wishes, neighbors, isCurrent) {
  return wishes.map(([left, right]) => ({
    left,
    right,
    satisfied: isCurrent && neighbors ? Boolean(neighbors[left]?.includes(right)) : null
  }));
}

function groupLayoutEntries(entries, groups) {
  const standalone = entries.filter((entry) => !entry.groupKey).map((entry) => ({ type: 'state', entry }));
  const grouped = groups.map((group) => ({
    type: 'group',
    group,
    members: entries.filter((entry) => entry.groupKey === group.key)
  })).filter((item) => item.members.length > 0);
  return [...standalone, ...grouped];
}

export { formatMapKm2, groupLayoutEntries, resolveWishStatus };
