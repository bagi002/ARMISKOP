const INCOME_SOURCES = [
  { key: 'territoryIncome', label: 'Teritorija', tone: 'territory' },
  { key: 'taxIncome', label: 'Porez gradova', tone: 'tax' },
  { key: 'factoryIncome', label: 'Fabrike', tone: 'factory' },
  { key: 'developmentIncome', label: 'Razvojne kompanije', tone: 'development' },
  { key: 'diasporaIncome', label: 'Dijaspora', tone: 'diaspora' },
  { key: 'confederationIncome', label: 'Doprinosi članica', tone: 'confederation' }
];

// Izvori prihoda po potezu sa udelom u ukupnom prihodu; izvori bez prihoda se ne prikazuju.
function buildIncomeSegments(breakdown) {
  if (!breakdown) return [];
  const total = INCOME_SOURCES.reduce((sum, source) => sum + Math.max(Number(breakdown[source.key]) || 0, 0), 0);
  if (total <= 0) return [];
  return INCOME_SOURCES
    .map((source) => ({ ...source, value: Math.max(Number(breakdown[source.key]) || 0, 0) }))
    .filter((segment) => segment.value > 0)
    .map((segment) => ({ ...segment, percent: (segment.value / total) * 100 }));
}

function resolveEmploymentShare(employed, unemployed) {
  const total = Number(employed ?? 0) + Number(unemployed ?? 0);
  return total > 0 ? (Number(employed ?? 0) / total) * 100 : 0;
}

function formatShare(percent) {
  return `${Number(percent ?? 0).toLocaleString('sr-RS', { maximumFractionDigits: 0 })}%`;
}

function formatSignedPopulation(value) {
  const number = Math.round(Number(value ?? 0));
  return `${number > 0 ? '+' : ''}${number.toLocaleString('sr-RS')}`;
}

function resolveChangeTone(value) {
  if (value > 0) return 'positive';
  return value < 0 ? 'negative' : '';
}

export { INCOME_SOURCES, buildIncomeSegments, formatShare, formatSignedPopulation, resolveChangeTone, resolveEmploymentShare };
