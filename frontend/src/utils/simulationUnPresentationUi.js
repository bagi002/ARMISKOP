import { resolveCurrentMonthName } from './simulationDate';

const categoryLabelByValue = {
  small_arms: 'Puške',
  armored_vehicles: 'Oklopna vozila',
  artillery: 'Artiljerija',
  tanks: 'Tenkovi',
  pvo: 'PVO',
  helicopters: 'Helikopteri',
  aircraft: 'Avioni'
};

const categoryOptions = Object.entries(categoryLabelByValue).map(([value, label]) => ({ value, label }));

const membershipEventLabelByType = {
  joined: 'Primljena u UN',
  admission_rejected: 'Odbijen prijem',
  withdrawal: 'Istupila iz UN',
  expulsion: 'Isključena iz UN'
};

function resolveUnMajorityVoteThreshold(memberCount) {
  const normalizedMemberCount = Number(memberCount);

  if (!Number.isFinite(normalizedMemberCount) || normalizedMemberCount <= 0) {
    return 1;
  }

  return Math.floor(normalizedMemberCount / 2) + 1;
}

function formatUnInGameDate(year, month) {
  const normalizedYear = Number(year);
  const normalizedMonth = Number(month);

  if (!Number.isInteger(normalizedYear) || normalizedYear <= 0) {
    return '-';
  }

  if (!Number.isInteger(normalizedMonth) || normalizedMonth < 1 || normalizedMonth > 12) {
    return `${normalizedYear}.`;
  }

  return `${resolveCurrentMonthName(normalizedMonth)} ${normalizedYear}.`;
}

function resolveUnEntityTypeLabel(isConfederation) {
  return isConfederation ? 'Konfederacija' : 'Država';
}

function formatUnEntityOptionLabel(entity) {
  const stateName = String(entity?.stateName ?? '').trim();

  if (!stateName) {
    return '';
  }

  return `${stateName} (${resolveUnEntityTypeLabel(entity?.isConfederation)})`;
}

function formatUnLimitLabel(limit) {
  const categoryLabel = limit?.category ? categoryLabelByValue[limit.category] ?? limit.category : '';
  const threshold = Number(limit?.threshold ?? 0).toLocaleString('sr-RS');

  if (limit?.limitType === 'army_points_limit') {
    return `Najviše ${threshold} poena vojske`;
  }

  if (limit?.limitType === 'territory_limit') {
    return `Najviše ${threshold} teritorija`;
  }

  if (limit?.limitType === 'category_quantity_limit') {
    return `${categoryLabel}: najviše ${threshold} komada`;
  }

  return 'Nepoznata obaveza';
}

function resolveUnResolutionStatusLabel(resolution) {
  if (resolution?.isRevoked) {
    return resolution.revokedByResolutionKind === 'amendment' ? 'Izmijenjena' : 'Van snage';
  }

  if (resolution?.status === 'adopted') {
    return resolution.isEnforced ? 'Na snazi' : 'Usvojena';
  }

  if (resolution?.status === 'rejected') {
    return 'Odbijena';
  }

  return 'Na glasanju';
}

function resolveUnResolutionStatusTone(resolution) {
  if (resolution?.isRevoked) {
    return 'revoked';
  }

  if (resolution?.status === 'adopted' && !resolution.isEnforced) {
    return 'completed';
  }

  return resolution?.status ?? 'pending';
}

function resolveUnMembershipStatusLabel(status) {
  if (status === 'approved') {
    return 'Prijem usvojen';
  }

  if (status === 'rejected') {
    return 'Prijem odbijen';
  }

  return 'Na glasanju';
}

function resolveUnMembershipEventLabel(eventType) {
  return membershipEventLabelByType[eventType] ?? eventType;
}

export {
  categoryLabelByValue,
  categoryOptions,
  formatUnEntityOptionLabel,
  formatUnInGameDate,
  formatUnLimitLabel,
  resolveUnEntityTypeLabel,
  resolveUnMajorityVoteThreshold,
  resolveUnMembershipEventLabel,
  resolveUnMembershipStatusLabel,
  resolveUnResolutionStatusLabel,
  resolveUnResolutionStatusTone
};
