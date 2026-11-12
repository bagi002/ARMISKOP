const TURN_ADVANCED_EVENT = 'armiskop:turn-advanced';
const READ_KEY_PREFIX = 'armiskop.chronicle.read.';

const CHRONICLE_CATEGORIES = [
  { key: 'war', label: 'Ratovi' },
  { key: 'economy', label: 'Ekonomija' },
  { key: 'industry', label: 'Industrija' },
  { key: 'politics', label: 'Politika i UN', includes: ['politics', 'un'] },
  { key: 'record', label: 'Rekordi' }
];

const MONTHS = ['januar', 'februar', 'mart', 'april', 'maj', 'jun', 'jul', 'avgust', 'septembar', 'oktobar', 'novembar', 'decembar'];

function announceTurnAdvanced(simulationId) {
  globalThis.dispatchEvent?.(new CustomEvent(TURN_ADVANCED_EVENT, { detail: { simulationId: Number(simulationId) } }));
}

function readKey(simulationId, playerId) {
  return `${READ_KEY_PREFIX}${simulationId}${playerId ? `.${playerId}` : ''}`;
}

// Marker procitanog izdanja vazi po simulaciji i igracu; null znaci da hronika jos nije otvarana.
function readChronicleMarker(simulationId, playerId) {
  const raw = globalThis.localStorage?.getItem(readKey(simulationId, playerId));
  const value = Number(raw);
  return raw !== null && raw !== undefined && Number.isInteger(value) ? value : null;
}

function writeChronicleMarker(simulationId, playerId, turnNumber) {
  globalThis.localStorage?.setItem(readKey(simulationId, playerId), String(turnNumber));
}

function editionMonthLabel(edition) {
  const month = MONTHS[(edition.month ?? 1) - 1] ?? '';
  return `${month.charAt(0).toUpperCase()}${month.slice(1)} ${edition.year}.`;
}

function editionDateLabel(edition) {
  return `${MONTHS[(edition.month ?? 1) - 1] ?? ''} ${edition.year}, potez ${edition.turnNumber}`;
}

// Rubrika "frontline" sadrzi sve ratne vesti poteza, i one koje nisu stale na naslovnu stranu.
function editionStories(edition) {
  const all = [edition?.lead, ...(edition?.stories ?? []), ...(edition?.briefs ?? []), ...(edition?.more ?? []), ...(edition?.frontline ?? [])].filter(Boolean);
  return [...new Map(all.map((story) => [story.key, story])).values()];
}

function storiesForTab(edition, tabKey, ownsState) {
  const stories = editionStories(edition);
  if (tabKey === 'war' && edition?.frontline?.length) return edition.frontline;
  if (tabKey === 'mine') {
    return stories.filter((story) => story.links.some((link) => link.kind === 'state' && ownsState(link.id)));
  }
  const category = CHRONICLE_CATEGORIES.find((entry) => entry.key === tabKey);
  if (!category) return stories;
  const included = category.includes ?? [category.key];
  return stories.filter((story) => included.includes(story.category));
}

function chronicleLinkTarget(simulationId, link) {
  const base = `/simulations/${simulationId}`;
  if (link.kind === 'state') return `${base}/states/${link.id}`;
  if (link.kind === 'city') return `${base}/cities/${link.id}`;
  if (link.kind === 'war') return `${base}/wars/${link.id}`;
  if (link.kind === 'battle') return `${base}/wars/${link.warId}/battles/${link.id}`;
  if (link.kind === 'engineer') return `${base}/engineers?engineer=${link.id}`;
  if (link.kind === 'engineers') return `${base}/engineers?state=${link.id}`;
  if (link.kind === 'company') return `${base}/companies/${link.id}`;
  if (link.kind === 'army') return `${base}/armies/${link.id}`;
  return `${base}/un`;
}

function formatChronicleNumber(value) {
  if (value === null || value === undefined) return '-';
  return Number(value).toLocaleString('sr-Latn', { maximumFractionDigits: 1 });
}

function formatChronicleDelta(delta) {
  if (delta === null || delta === undefined || delta === 0) return '';
  return `${delta > 0 ? '+' : ''}${formatChronicleNumber(delta)}`;
}

export {
  CHRONICLE_CATEGORIES,
  TURN_ADVANCED_EVENT,
  announceTurnAdvanced,
  chronicleLinkTarget,
  editionDateLabel,
  editionMonthLabel,
  editionStories,
  formatChronicleDelta,
  formatChronicleNumber,
  readChronicleMarker,
  storiesForTab,
  writeChronicleMarker
};
