// Najveci rast poteza: vojska (poeni), prihod, BDP po stanovniku i indeks znanja (REQ-SW-279).
const TURN_METRICS = [
  { metric: 'armyPoints', category: 'war' },
  { metric: 'income', category: 'economy' },
  { metric: 'gdpPerCapita', category: 'economy' },
  { metric: 'knowledge', category: 'economy' }
];

function topGrowth(prev, next, metric) {
  return Object.entries(next.states)
    .map(([id, state]) => {
      const before = prev.states[id]?.[metric];
      const after = state[metric];
      if (!Number.isFinite(before) || !Number.isFinite(after)) return null;
      return { state: { id: Number(id), name: state.name }, previous: before, value: after, delta: after - before };
    })
    .filter((entry) => entry && entry.delta > 0)
    .sort((a, b) => b.delta - a.delta || a.state.id - b.state.id)[0] ?? null;
}

function buildTurnLeaders(prev, next, turnNumber) {
  if (!prev?.states || !next?.states) return [];
  return TURN_METRICS.flatMap(({ metric, category }) => {
    const top = topGrowth(prev, next, metric);
    if (!top) return [];
    return [{
      key: `turn_top_growth:${metric}:${turnNumber}`,
      type: 'turn_top_growth',
      category,
      importance: 30,
      payload: { metric, ...top, percent: top.previous > 0 ? Math.round((top.delta / top.previous) * 100) : null }
    }];
  });
}

export { buildTurnLeaders };
