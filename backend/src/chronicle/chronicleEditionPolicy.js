import { buildEditorial } from './chronicleEditorial.js';
import { renderChronicleStory } from './chronicleTemplates.js';

// Sklapanje izdanja hronike: spajanje, rangiranje i izbor vesti, traka statistike (REQ-SW-240, REQ-SW-243, REQ-SW-276, REQ-SW-280).
const STORY_LIMIT = 8;
const BRIEF_LIMIT = 16;
const CATEGORY_STORY_LIMIT = 3;
const QUIET_HEADLINE = 'MIRAN POTEZ U SVETU';

const STAT_DEFINITIONS = [
  { key: 'population', label: 'Stanovnistvo sveta' },
  { key: 'unemploymentPercent', label: 'Nezaposlenost sveta (%)' },
  { key: 'activeWars', label: 'Aktivni ratovi' },
  { key: 'armyPoints', label: 'Ukupna vojna moc' },
  { key: 'unTreasury', label: 'Trezor UN' }
];

function attachReport(event, report) {
  return report ? { ...event, payload: { ...event.payload, report: { type: report.type, payload: report.payload } } } : event;
}

// Izvestaj bitke koja je zavrsena (ili rata koji je okoncan) u istom potezu pripaja se vesti o zavrsetku.
function mergeEvents(events) {
  const battleReports = new Map(events.filter((event) => event.type === 'battle_report').map((event) => [event.payload.battleId, event]));
  const warReports = new Map(events.filter((event) => event.type === 'war_report').map((event) => [event.payload.warId, event]));
  const used = new Set();
  const merged = events.map((event) => {
    let report = null;
    if (event.type === 'battle_end') report = battleReports.get(event.payload.battleId);
    if (event.type === 'war_end' || (event.type === 'peace' && event.payload.endedWar)) report = warReports.get(event.payload.warId);
    if (report) used.add(report.key);
    return attachReport(event, report);
  });
  return merged.filter((event) => !used.has(event.key));
}

// Najveci rast vojske poteza za drzavu koja vec ima vest o jacanju vojske spaja se u tu vest.
function mergeDuplicates(events) {
  const armyGrowth = new Map(events.filter((event) => event.type === 'army_growth').map((event) => [Number(event.payload.state?.id), event]));
  const topArmy = events.find((event) => event.type === 'turn_top_growth' && event.payload.metric === 'armyPoints'
    && armyGrowth.has(Number(event.payload.state?.id)));
  if (!topArmy) return events;
  const target = armyGrowth.get(Number(topArmy.payload.state.id));
  return events
    .filter((event) => event !== topArmy)
    .map((event) => (event === target ? { ...event, payload: { ...event.payload, topOfTurn: true } } : event));
}

const MAGNITUDE_FIELDS = ['totalValue', 'amount', 'delta', 'territory', 'value', 'quantity'];

function magnitude(event) {
  const payload = event.payload ?? {};
  const field = MAGNITUDE_FIELDS.find((key) => Number.isFinite(Number(payload[key])) && payload[key] !== null);
  return field ? Math.abs(Number(payload[field])) : 0;
}

// Pri istoj vaznosti prednost ima veca vrednost (iznos, poeni, km2), pa tek onda kljuc.
function rankEvents(events) {
  return [...events].sort((a, b) => b.importance - a.importance || magnitude(b) - magnitude(a) || a.key.localeCompare(b.key));
}

// Najvise CATEGORY_STORY_LIMIT vesti iste rubrike medju glavnim vestima; visak prelazi u kratke vesti.
function pickStories(ranked) {
  const counts = new Map();
  const stories = [];
  const rest = [];
  ranked.forEach((story) => {
    const count = counts.get(story.category) ?? 0;
    if (stories.length < STORY_LIMIT && count < CATEGORY_STORY_LIMIT) {
      stories.push(story);
      counts.set(story.category, count + 1);
    } else {
      rest.push(story);
    }
  });
  return { stories, rest };
}

function buildStats(previous, next) {
  return STAT_DEFINITIONS.map(({ key, label }) => {
    const value = next?.world?.[key] ?? null;
    const before = previous?.world?.[key] ?? null;
    return {
      key,
      label,
      value,
      previous: before,
      delta: value !== null && before !== null ? Math.round((value - before) * 100) / 100 : null
    };
  });
}

function buildChronicleEdition({ simulationId, turn, events, previousSnapshot, snapshot }) {
  const ranked = rankEvents(mergeDuplicates(mergeEvents(events)))
    .map((event) => renderChronicleStory(event, simulationId, turn.turnNumber))
    .filter(Boolean);
  const lead = ranked[0] ? { ...ranked[0], title: ranked[0].title.toUpperCase() } : null;
  const { stories, rest } = pickStories(ranked.slice(1));
  return {
    turnNumber: turn.turnNumber,
    year: turn.year,
    month: turn.month,
    headline: lead?.title ?? QUIET_HEADLINE,
    editorial: buildEditorial(ranked[0], stories),
    lead,
    stories,
    briefs: rest.slice(0, BRIEF_LIMIT),
    more: rest.slice(BRIEF_LIMIT),
    frontline: ranked.filter((story) => story.category === 'war'),
    stats: buildStats(previousSnapshot, snapshot)
  };
}

export { BRIEF_LIMIT, STORY_LIMIT, buildChronicleEdition, mergeEvents };
