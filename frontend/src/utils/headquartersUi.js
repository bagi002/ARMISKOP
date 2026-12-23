import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber.js';

// Srediste, pocetna partije (REQ-SW-584, REQ-SW-954): plocice i top liste GM-a, stanje sazetka i vijesti posljednjeg poteza.

function territorialStates(states) {
  return (states ?? []).filter((state) => !state.isUnEntity);
}

function sumBy(states, read) {
  return states.reduce((sum, state) => sum + (Number(read(state)) || 0), 0);
}

// Konfederacija vec sabira teritoriju i snagu svojih clanica, pa se clanica cija je konfederacija u skupu
// ne broji drugi put; budzet i prihod ima svaka drzava za sebe.
function totalsOf(states) {
  const ids = new Set(states.map((state) => Number(state.id)));
  const leaves = states.filter((state) => !state.confederationId || !ids.has(Number(state.confederationId)));
  return {
    budget: sumBy(states, (state) => state.startingBudgetEur),
    territory: sumBy(leaves, (state) => state.territoryKm2),
    points: sumBy(leaves, (state) => state.points),
    gdp: sumBy(states, (state) => state.turnIncome)
  };
}

// Plocice GM-a: cijeli svijet. Igrac svoj budzet vidi u HUD-u, a zadatke u "Za ovaj potez" (REQ-SW-954).
function buildWorldTiles(states) {
  const all = territorialStates(states);
  const totals = totalsOf(all);
  return [
    { key: 'budget', label: 'Ukupan budžet', value: formatRoundedCurrency(totals.budget) },
    { key: 'gdp', label: 'Prihod po potezu', value: formatRoundedCurrency(totals.gdp) },
    { key: 'army', label: 'Snaga vojske', value: formatRoundedNumber(totals.points) },
    { key: 'territory', label: 'Teritorija', value: `${formatRoundedNumber(totals.territory)} km²` },
    { key: 'states', label: 'Države', value: String(all.length) }
  ];
}

// Prikaz koristi samo zavrseni zahtjev za trenutnu partiju, sjediste i osvjezavanje.
function readCommandSummary(result, scope, version) {
  const current = scope && result?.scope === scope ? result : null;
  const summaryLoading = Boolean(scope && current?.version !== version);
  return {
    summary: current?.summary ?? null,
    summaryError: summaryLoading ? '' : current?.error ?? '',
    summaryLoading
  };
}

const STORY_CATEGORY_LABELS = Object.freeze({ war: 'Rat', economy: 'Ekonomija', industry: 'Industrija', politics: 'Politika', un: 'UN', record: 'Rekord' });

// Depese GM-a: naslovi iz hronike posljednjeg poteza (glavna vijest, price, kratke vijesti).
function buildDispatchFeed(edition, limit = 6) {
  if (!edition) return [];
  const stories = [edition.lead, ...(edition.stories ?? []), ...(edition.briefs ?? [])].filter(Boolean);
  return stories.slice(0, limit).map((story, index) => ({
    key: story.key ?? `story-${index}`,
    category: story.category ?? 'politics',
    title: story.title ?? ''
  }));
}

// Globalne top liste (top 3) u GM-u.
const RANKINGS = Object.freeze([
  { key: 'budget', title: 'Budžet', read: (state) => state.startingBudgetEur, format: (value) => formatRoundedCurrency(value) },
  { key: 'territory', title: 'Teritorija', read: (state) => state.territoryKm2, format: (value) => `${formatRoundedNumber(value)} km²` },
  { key: 'points', title: 'Snaga vojske', read: (state) => state.points, format: (value) => formatRoundedNumber(value) },
  { key: 'knowledge', title: 'Indeks znanja', read: (state) => state.knowledgeIndex ?? 0, format: (value) => formatRoundedNumber(value) }
]);

function buildTopRankings(states, size = 3) {
  const all = territorialStates(states);
  return RANKINGS.map((ranking) => ({
    key: ranking.key,
    title: ranking.title,
    rows: [...all]
      .sort((left, right) => (Number(ranking.read(right)) || 0) - (Number(ranking.read(left)) || 0))
      .slice(0, size)
      .map((state) => ({ id: Number(state.id), name: state.name, value: ranking.format(Number(ranking.read(state)) || 0) }))
  }));
}

export { STORY_CATEGORY_LABELS, buildDispatchFeed, buildTopRankings, buildWorldTiles, readCommandSummary };
