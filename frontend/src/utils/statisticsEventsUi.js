import { formatTurnLabel } from './statisticsUi.js';

// Veliki događaji na grafikonu Statistike (REQ-SW-1459). Oznaka je slovo u obliku po vrsti, pa boja nije jedini znak.
const EVENT_KINDS = {
  war: { label: 'Početak rata', letter: 'R' },
  peace: { label: 'Kraj rata', letter: 'M' },
  independence: { label: 'Nezavisnost', letter: 'N' }
};
const MIN_GAP = 24;

// Samo događaji država koje su na grafikonu.
function eventsOfStates(events, stateIds) {
  const shown = new Set(stateIds.map(Number));
  return (events ?? []).filter((event) => EVENT_KINDS[event.kind] && event.stateIds.some((id) => shown.has(Number(id))));
}

const describeEvent = (event, turn) => ({ key: event.key, date: `${formatTurnLabel(turn)}, potez ${turn.turnNumber}`, text: `${EVENT_KINDS[event.kind].label}: ${event.title}` });

// Oznake bliže od MIN_GAP spajaju se u jednu sa brojem; `xOf` daje mjesto poteza na osi.
function groupEventMarks(events, turns, xOf) {
  const indexes = new Map(turns.map((turn, index) => [turn.turnNumber, index]));
  const groups = [];
  events.filter((event) => indexes.has(event.turnNumber)).sort((left, right) => left.turnNumber - right.turnNumber).forEach((event) => {
    const index = indexes.get(event.turnNumber);
    const x = xOf(index);
    const last = groups.at(-1);
    const entry = { ...describeEvent(event, turns[index]), kind: event.kind, x };
    if (last && x - last.entries[0].x < MIN_GAP) last.entries.push(entry);
    else groups.push({ entries: [entry] });
  });
  return groups.map(({ entries }) => {
    const kinds = new Set(entries.map((entry) => entry.kind));
    const kind = kinds.size === 1 ? entries[0].kind : 'mixed';
    return {
      key: entries[0].key, kind, entries, x: (entries[0].x + entries.at(-1).x) / 2,
      text: entries.length > 1 ? String(entries.length) : EVENT_KINDS[kind].letter,
      label: entries.map((entry) => `${entry.date}, ${entry.text}`).join('. ')
    };
  });
}

export { EVENT_KINDS, eventsOfStates, groupEventMarks };
