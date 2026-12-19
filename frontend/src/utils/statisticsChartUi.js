// Legenda, tastatura i tabela po potezima za grafikone statistike (REQ-SW-1080).
const CHART_VIEWS = Object.freeze([
  { key: 'chart', label: 'Grafikon' },
  { key: 'table', label: 'Tabela po potezima' }
]);

function latestValue(line, turns) {
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    const value = line.values.get(turns[index].turnNumber);
    if (value !== undefined) return value;
  }
  return undefined;
}

// Vrijednost svake serije za izabrani potez; bez izbora posljednja poznata vrijednost serije.
function legendRows(lines, turns, turnIndex = null) {
  const turn = turnIndex === null ? null : turns[turnIndex];
  return lines.map((line) => ({
    key: line.key,
    label: line.label,
    color: line.color,
    value: turn ? line.values.get(turn.turnNumber) : latestValue(line, turns)
  }));
}

// Strelice lijevo i desno pomjeraju izabrani potez; Home i End idu na prvi i posljednji; Escape briše izbor.
function moveChartIndex(count, index, key) {
  if (count <= 0) return null;
  const current = index ?? count - 1;
  if (key === 'ArrowLeft') return Math.max(0, index === null ? count - 1 : current - 1);
  if (key === 'ArrowRight') return Math.min(count - 1, index === null ? count - 1 : current + 1);
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key === 'Escape') return null;
  return index;
}

// Redovi tabele: najnoviji potez prvi, po jedna kolona za svaku seriju.
function buildSeriesTableRows(turns, lines) {
  return [...turns].reverse().map((turn) => ({
    id: turn.turnNumber,
    turn,
    values: Object.fromEntries(lines.map((line) => [line.key, line.values.get(turn.turnNumber)]))
  }));
}

function resolveChartView(value) {
  return CHART_VIEWS.some((view) => view.key === value) ? value : 'chart';
}

export { CHART_VIEWS, buildSeriesTableRows, legendRows, moveChartIndex, resolveChartView };
