import { formatRoundedCurrency } from './displayNumber.js';

// Pregled "Moje drzave" kao komandni pult (REQ-SW-622): jedna lista "Odluke i upozorenja" spaja otvorene
// stavke igraca (command-summary) i upozorenja drzave (stateAlertsUi), sortirano hitno -> paznja -> predlog.
// Akcija stavke: { label, to } (link), { label, section, view? } (sekcija drzave) ili { label, command } (depese / inbox).

const TONE_ORDER = Object.freeze({ bad: 0, warn: 1, info: 2 });
const TONE_LABELS = Object.freeze({ bad: 'Hitno', warn: 'Paznja', info: 'Predlog' });
const SECTION_ALIASES = Object.freeze({ education: 'people' });

function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

// Otvorene stavke igraca iz command-summary (samo partija sa sjedistima).
function summaryItems(summary, simulationId) {
  const counts = summary?.counts ?? {};
  const base = `/simulations/${simulationId}`;
  const items = [
    Number(counts.peaceOffers) > 0 ? {
      key: 'peace', tone: 'bad', title: plural(Number(counts.peaceOffers), 'ponuda mira ceka tvoj odgovor', 'ponude mira cekaju tvoj odgovor'),
      detail: 'Pregovor traje dok se strane ne dogovore ili ne istekne broj rundi.', action: { label: 'Odgovori', to: `${base}/wars?tab=peace` }
    } : null,
    Number(counts.pendingDecisions) > 0 ? {
      key: 'decisions', tone: 'bad', title: plural(Number(counts.pendingDecisions), 'odluka vlade ceka', 'odluke vlade cekaju'),
      detail: 'Ministri i AI drzave traze tvoju potvrdu prije sljedeceg poteza.', action: { label: 'Odluci', command: 'dispatch' }
    } : null,
    Number(counts.proposalsAwaiting) > 0 ? {
      key: 'proposals', tone: 'warn', title: plural(Number(counts.proposalsAwaiting), 'predlog trazi tvoj pristanak', 'predloga traze tvoj pristanak'),
      detail: 'Drugi igrac ceka da prihvatis ili odbijes.', action: { label: 'Otvori predloge', command: 'inbox' }
    } : null,
    Number(counts.incomingOffers) > 0 ? {
      key: 'offers', tone: 'warn', title: plural(Number(counts.incomingOffers), 'diplomatska ponuda', 'diplomatskih ponuda'),
      detail: 'Sporazumi i ultimatumi drugih drzava.', action: { label: 'Diplomatija', to: `${base}/diplomacy` }
    } : null
  ];
  return items.filter(Boolean);
}

function settlementItem(settlement) {
  if (!settlement || settlement.after >= 0) return null;
  return {
    key: 'settlement', tone: 'bad', title: 'Budzet ne pokriva sljedeci obracun',
    detail: `Manjak ${formatRoundedCurrency(-settlement.after)}; rate ce kasniti ili ce budzet otici u minus.`,
    action: { label: 'Raspodjela budzeta', section: 'economy', view: 'budgets' }
  };
}

function alertItem(alert, simulationId) {
  const action = alert.action?.cityId
    ? { label: alert.action.label, to: `/simulations/${simulationId}/cities/${alert.action.cityId}?tab=universities&university=new` }
    : alert.action?.tab ? { label: alert.action.label, section: SECTION_ALIASES[alert.action.tab] ?? alert.action.tab } : null;
  return { key: `alert-${alert.key}`, tone: alert.tone, title: alert.title, detail: alert.detail, action };
}

function buildCommandQueue({ summary = null, alerts = [], settlement = null, simulationId }) {
  const items = [...summaryItems(summary, simulationId), settlementItem(settlement), ...alerts.map((alert) => alertItem(alert, simulationId))]
    .filter(Boolean);
  return items
    .map((item, index) => ({ ...item, order: index, toneLabel: TONE_LABELS[item.tone] ?? TONE_LABELS.info }))
    .sort((left, right) => (TONE_ORDER[left.tone] ?? 3) - (TONE_ORDER[right.tone] ?? 3) || left.order - right.order);
}

function describeQueue(items) {
  if (!items.length) return 'sve je pod kontrolom';
  const urgent = items.filter((item) => item.tone === 'bad').length;
  return `${plural(items.length, 'stavka', 'stavki')}${urgent ? ` · ${urgent} hitno` : ''}`;
}

export { TONE_LABELS, buildCommandQueue, describeQueue };
