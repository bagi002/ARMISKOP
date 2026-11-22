// Kriske kruznog grafikona nacionalnog sastava (REQ-SW-211): najvise 8 nacionalnosti, ostale u "Ostali".
const MAX_NATIONALITY_SLICES = 8;
const FALLBACK_COLORS = ['#6aa7e8', '#e8a76a', '#8fd18f', '#d98ad9', '#e8d36a', '#6ad1d1', '#e86a6a', '#a08fe8'];
const OTHERS_COLOR = '#6b7a90';

function nationalityColor(entry, index = 0) {
  return entry.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length];
}

function buildNationalitySlices(entries, maxSlices = MAX_NATIONALITY_SLICES) {
  const sorted = [...(entries ?? [])].sort((left, right) => right.population - left.population);
  const visible = sorted.length > maxSlices ? sorted.slice(0, maxSlices - 1) : sorted;
  const hidden = sorted.slice(visible.length);
  const slices = visible.map((entry, index) => ({
    key: String(entry.nationalityId),
    label: entry.name,
    population: entry.population,
    percent: entry.percent,
    color: nationalityColor(entry, index),
    isHome: entry.isHome
  }));
  if (hidden.length > 0) {
    slices.push({
      key: 'others',
      label: `Ostali (${hidden.length})`,
      population: hidden.reduce((sum, entry) => sum + entry.population, 0),
      percent: hidden.reduce((sum, entry) => sum + entry.percent, 0),
      color: OTHERS_COLOR,
      isHome: false
    });
  }
  return slices;
}

// Luk svake kriske kao stroke-dasharray na krugu obima 100 (procenti direktno).
function buildDonutArcs(slices) {
  let offset = 0;
  return slices.map((slice) => {
    const arc = { ...slice, dash: slice.percent, offset: -offset };
    offset += slice.percent;
    return arc;
  });
}

export { MAX_NATIONALITY_SLICES, buildDonutArcs, buildNationalitySlices, nationalityColor };
