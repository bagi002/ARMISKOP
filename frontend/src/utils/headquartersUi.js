import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber.js';

// Stab, pocetna partije (REQ-SW-584, UI-04): plocice, panel "Moja drzava" i depese sa posljednjeg poteza.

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

// Plocice: igrac vidi svoje drzave, GM cijeli svijet.
function buildHeadquartersTiles(states, { ownedIds = null, warCount = null } = {}) {
  const all = territorialStates(states);
  const counted = ownedIds ? all.filter((state) => ownedIds.includes(Number(state.id))) : all;
  const totals = totalsOf(counted);
  const tiles = [
    { key: 'budget', label: ownedIds ? 'Moj budzet' : 'Ukupan budzet', value: formatRoundedCurrency(totals.budget), tone: 'gold' },
    { key: 'gdp', label: 'Prihod po potezu', value: formatRoundedCurrency(totals.gdp) },
    { key: 'army', label: 'Snaga vojske', value: formatRoundedNumber(totals.points) },
    { key: 'territory', label: 'Teritorija', value: `${formatRoundedNumber(totals.territory)} km²` }
  ];
  if (ownedIds || warCount !== null) tiles.push({ key: 'wars', label: 'Aktivni ratovi', value: warCount === null ? '—' : String(warCount), tone: warCount > 0 ? 'red' : 'neutral' });
  else tiles.push({ key: 'states', label: 'Drzave', value: String(counted.length) });
  return tiles;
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

// Otvorene stavke igraca: broj i kuda vodi (link ili radnja u ljusci).
function buildOpenItems(summary, simulationId) {
  const counts = summary?.counts ?? {};
  return [
    { key: 'decisions', label: 'Odluke na cekanju', count: Number(counts.pendingDecisions) || 0, action: 'dispatch' },
    { key: 'proposals', label: 'Predlozi za moj pristanak', count: Number(counts.proposalsAwaiting) || 0, action: 'inbox' },
    // REQ-SW-661: na Sredistu otvara dosije umjesto odlaska na Diplomatiju.
    { key: 'offers', label: 'Dolazne diplomatske ponude', count: Number(counts.incomingOffers) || 0, action: 'inbound-mail' },
    // Pregovori o miru koji cekaju moj odgovor (REQ-SW-609) vode na tab "Mir u toku" ratne sobe (REQ-SW-610).
    { key: 'peace', label: 'Ponude mira za mene', count: Number(counts.peaceOffers) || 0, to: `/simulations/${simulationId}/wars?tab=peace` }
  ];
}

function countOpenItems(summary) {
  return buildOpenItems(summary, 0).reduce((sum, item) => sum + item.count, 0);
}

// Drzave igraca za panel: ime, budzet, teritorija i snaga vojske, sa linkom na drzavu.
function buildOwnedStateRows(states, ownedIds, simulationId) {
  return territorialStates(states)
    .filter((state) => ownedIds.includes(Number(state.id)))
    .map((state) => ({
      id: Number(state.id),
      name: state.name,
      color: state.color ?? null,
      budget: formatRoundedCurrency(state.startingBudgetEur),
      territory: `${formatRoundedNumber(state.territoryKm2)} km²`,
      points: formatRoundedNumber(state.points),
      to: `/simulations/${simulationId}/states/${state.id}`
    }));
}

// Depese: naslovi iz hronike posljednjeg poteza (glavna vijest, price, kratke vijesti).
function buildDispatchFeed(edition, limit = 6) {
  if (!edition) return [];
  const stories = [edition.lead, ...(edition.stories ?? []), ...(edition.briefs ?? [])].filter(Boolean);
  return stories.slice(0, limit).map((story, index) => ({
    key: story.key ?? `story-${index}`,
    category: story.category ?? 'politics',
    title: story.title ?? ''
  }));
}

// Globalne top liste (top 3) ispod panela igraca.
const RANKINGS = Object.freeze([
  { key: 'budget', title: 'Budzet', read: (state) => state.startingBudgetEur, format: (value) => formatRoundedCurrency(value) },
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

export { buildDispatchFeed, buildTopRankings, buildHeadquartersTiles, buildOpenItems, buildOwnedStateRows, countOpenItems, readCommandSummary };
