import { unMeasureTypeOptions } from './simulationUnMeasureUi';

const ARCHIVE_GROUPS = Object.freeze([
  {
    key: 'enforced',
    label: 'Na snazi',
    hint: 'Trajne mjere, mandati i mjere koje trenutno važe.'
  },
  {
    key: 'completed',
    label: 'Završene',
    hint: 'Usvojene odluke čije je dejstvo iskorišćeno: ukidanja, isplaćena pomoć, mjere za završene ratove.'
  },
  {
    key: 'revoked',
    label: 'Zamijenjene i ukinute',
    hint: 'Odluke koje je kasnija rezolucija zamijenila ili stavila van snage.'
  },
  {
    key: 'rejected',
    label: 'Odbijene',
    hint: 'Prijedlozi koji nisu dobili potrebnu većinu.'
  }
]);

const ARCHIVE_SORT_OPTIONS = Object.freeze([
  { value: 'newest', label: 'Najnovije odluke prvo' },
  { value: 'oldest', label: 'Najstarije odluke prvo' },
  { value: 'number', label: 'Po broju rezolucije' }
]);

// Oznake vrste rezolucije i vrsta odredbi; filter arhive radi po bilo kojoj od njih (REQ-SW-203).
const RESOLUTION_TYPE_LABELS = Object.freeze({
  new: 'Nova',
  amendment: 'Izmjena',
  repeal: 'Ukidanje',
  rules: 'Trajna pravila',
  war_mandate: 'Mandat UN vojske',
  peacekeeping: 'Mirovna misija',
  ...Object.fromEntries(unMeasureTypeOptions.map((option) => [option.value, option.label]))
});

function listResolutionTags(resolution) {
  return [resolution.resolutionKind, ...(resolution.provisionTypes ?? [])].filter(Boolean);
}

function resolveArchiveGroup(resolution) {
  if (resolution.isRevoked) {
    return 'revoked';
  }
  if (resolution.status === 'rejected') {
    return 'rejected';
  }
  return resolution.isEnforced ? 'enforced' : 'completed';
}

function resolveResolutionTypeLabel(resolutionType) {
  return RESOLUTION_TYPE_LABELS[resolutionType] ?? 'Rezolucija';
}

function countArchiveGroups(resolutions) {
  const counts = Object.fromEntries(ARCHIVE_GROUPS.map((group) => [group.key, 0]));
  resolutions.forEach((resolution) => {
    counts[resolveArchiveGroup(resolution)] += 1;
  });
  return counts;
}

function listArchiveTypeOptions(resolutions) {
  const types = [...new Set(resolutions.flatMap(listResolutionTags))];
  return types
    .map((value) => ({ value, label: resolveResolutionTypeLabel(value) }))
    .sort((left, right) => left.label.localeCompare(right.label, 'sr'));
}

function decisionKey(resolution) {
  const year = Number(resolution.decidedYear ?? resolution.createdYear ?? 0);
  const month = Number(resolution.decidedMonth ?? resolution.createdMonth ?? 0);
  return year * 12 + month;
}

function compareResolutions(sort) {
  return (left, right) => {
    if (sort === 'number') {
      return left.resolutionNumber - right.resolutionNumber;
    }
    const direction = sort === 'oldest' ? 1 : -1;
    const byDate = (decisionKey(left) - decisionKey(right)) * direction;
    return byDate !== 0 ? byDate : (left.resolutionNumber - right.resolutionNumber) * direction;
  };
}

function matchesQuery(resolution, query) {
  if (!query) {
    return true;
  }
  const haystack = [
    `#${resolution.resolutionNumber}`,
    resolution.title,
    resolution.description,
    resolution.proposerStateName,
    ...(resolution.targetStateNames ?? [])
  ].join(' ').toLowerCase();
  return haystack.includes(query);
}

function filterArchiveResolutions(resolutions, { group, query, type, sort }) {
  const normalizedQuery = String(query ?? '').trim().toLowerCase();
  return resolutions
    .filter((resolution) => group === 'all' || resolveArchiveGroup(resolution) === group)
    .filter((resolution) => !type || listResolutionTags(resolution).includes(type))
    .filter((resolution) => matchesQuery(resolution, normalizedQuery))
    .sort(compareResolutions(sort));
}

function groupArchiveResolutions(resolutions) {
  return ARCHIVE_GROUPS
    .map((group) => ({
      ...group,
      resolutions: resolutions.filter((resolution) => resolveArchiveGroup(resolution) === group.key)
    }))
    .filter((group) => group.resolutions.length > 0);
}

export {
  ARCHIVE_GROUPS,
  ARCHIVE_SORT_OPTIONS,
  countArchiveGroups,
  filterArchiveResolutions,
  groupArchiveResolutions,
  listArchiveTypeOptions,
  listResolutionTags,
  resolveArchiveGroup,
  resolveResolutionTypeLabel
};
