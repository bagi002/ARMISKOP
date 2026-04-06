import { resolveCurrentMonthName } from './simulationDate';

const categoryLabelByValue = {
  armored_vehicles: 'Oklopna vozila',
  artillery: 'Artiljerija',
  tanks: 'Tenkovi',
  pvo: 'PVO',
  helicopters: 'Helikopteri',
  aircraft: 'Avioni'
};

const categoryOptions = Object.entries(categoryLabelByValue).map(([value, label]) => ({ value, label }));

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
  return Boolean(isConfederation) ? 'Konfederacija' : 'Drzava';
}

function formatUnEntityOptionLabel(entity) {
  const stateName = String(entity?.stateName ?? '').trim();

  if (!stateName) {
    return '';
  }

  return `${stateName} (${resolveUnEntityTypeLabel(entity?.isConfederation)})`;
}

function formatUnRestrictionSummary(restrictions = {}) {
  const summaryItems = [];

  if (restrictions.marketPurchaseBan) {
    summaryItems.push('zabrana kupovine sa marketa');
  }

  if ((restrictions.blockedCategories ?? []).length > 0) {
    const categoryLabels = restrictions.blockedCategories.map((categoryValue) => categoryLabelByValue[categoryValue] ?? categoryValue);
    summaryItems.push(`zabrana kategorija: ${categoryLabels.join(', ')}`);
  }

  if (restrictions.unTaxPercent !== '' && restrictions.unTaxPercent !== null && restrictions.unTaxPercent !== undefined) {
    summaryItems.push(`UN procenat: ${Number(restrictions.unTaxPercent).toLocaleString('sr-RS')}%`);
  }

  return summaryItems.length > 0 ? summaryItems.join(' | ') : 'Bez dodatnih ogranicenja';
}

function formatUnConditionSummary(condition) {
  if (!condition?.type) {
    return 'Bez uslova';
  }

  if (condition.type === 'army_points_max') {
    return `Ako poeni vojske predju ${Number(condition.threshold).toLocaleString('sr-RS')}`;
  }

  if (condition.type === 'territory_max') {
    return `Ako teritorija predje ${Number(condition.threshold).toLocaleString('sr-RS')} km^2`;
  }

  if (condition.type === 'category_quantity_max') {
    const categoryLabel = categoryLabelByValue[condition.category] ?? condition.category;
    return `Ako kategorija "${categoryLabel}" predje ${Number(condition.threshold).toLocaleString('sr-RS')}`;
  }

  return 'Uslov nije definisan';
}

function resolveUnResolutionStatusLabel(status) {
  if (status === 'adopted') {
    return 'Usvojena';
  }

  if (status === 'rejected') {
    return 'Odbijena';
  }

  return 'Na glasanju';
}

function resolveUnMembershipStatusLabel(status) {
  if (status === 'approved') {
    return 'Usvojen prijem';
  }

  if (status === 'rejected') {
    return 'Odbijen prijem';
  }

  return 'Na glasanju';
}

export {
  categoryLabelByValue,
  categoryOptions,
  formatUnConditionSummary,
  formatUnEntityOptionLabel,
  formatUnInGameDate,
  formatUnRestrictionSummary,
  resolveUnEntityTypeLabel,
  resolveUnMajorityVoteThreshold,
  resolveUnMembershipStatusLabel,
  resolveUnResolutionStatusLabel
};
