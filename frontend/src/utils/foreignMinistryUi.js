import { TREATY_KINDS, formatRelation, relationTone } from './diplomacyUi.js';
import { RELATION_LEVELS } from '../../../shared/diplomacy/index.js';

// Ministarstvo spoljnih poslova (REQ-SW-591, UI-10): kartice drzava u odnosu na izabranu drzavu,
// plocice i tabovi ekrana. Boje odnosa su tonovi dizajn sistema.
const TONE_BY_LEVEL = Object.freeze({ friendly: 'green', warm: 'green', neutral: 'neutral', cold: 'gold', hostile: 'red' });
const LABEL_BY_LEVEL = Object.freeze(Object.fromEntries(RELATION_LEVELS.map((level) => [level.key, level.label])));

function buildRelationLookup(relations) {
  const map = new Map();
  (relations ?? []).forEach((row) => {
    map.set(`${row.stateAId}:${row.stateBId}`, Number(row.value));
    map.set(`${row.stateBId}:${row.stateAId}`, Number(row.value));
  });
  return map;
}

// Drzave cije odnose igrac vodi: GM sve, igrac svoje; posmatrac bez drzava gleda sve samo za citanje.
function resolveFocusOptions(states, access) {
  const owned = (states ?? []).filter((state) => access.ownsState(state.id));
  return owned.length > 0 ? { options: owned, readOnly: false } : { options: states ?? [], readOnly: true };
}

function resolveFocusId(options, requestedId) {
  const requested = Number(requestedId);
  if (options.some((state) => state.id === requested)) return requested;
  return options[0]?.id ?? null;
}

function treatiesBetween(treaties, leftId, rightId) {
  return (treaties ?? []).filter((treaty) =>
    (treaty.stateAId === leftId && treaty.stateBId === rightId) || (treaty.stateAId === rightId && treaty.stateBId === leftId));
}

// Kartica: odnos prema izabranoj drzavi (vrijednost, nivo, ton), reputacija i aktivni sporazumi para.
function buildStateCards({ focusId, states, relations, treaties }) {
  const lookup = buildRelationLookup(relations);
  return (states ?? [])
    .filter((state) => state.id !== focusId)
    .map((state) => {
      const value = lookup.get(`${focusId}:${state.id}`) ?? 0;
      const level = relationTone(value);
      return {
        id: state.id,
        name: state.name,
        color: state.color ?? null,
        isConfederation: Boolean(state.isConfederation),
        value,
        valueLabel: formatRelation(value),
        level,
        levelLabel: LABEL_BY_LEVEL[level] ?? level,
        tone: TONE_BY_LEVEL[level] ?? 'neutral',
        reputation: Math.round(Number(state.reputation ?? 0)),
        treaties: treatiesBetween(treaties, focusId, state.id).map((treaty) => TREATY_KINDS[treaty.kind]?.label ?? treaty.kind)
      };
    })
    .sort((left, right) => right.value - left.value || left.name.localeCompare(right.name));
}

function involves(entry, stateId, keys) {
  return keys.some((key) => entry[key] === stateId);
}

function buildMinistryTiles({ cards, focusState, offers, treaties }) {
  const focusId = focusState?.id ?? null;
  const friends = cards.filter((card) => card.value >= 15).length;
  const enemies = cards.filter((card) => card.value <= -15).length;
  const myOffers = (offers ?? []).filter((offer) => involves(offer, focusId, ['fromStateId', 'toStateId']));
  const incoming = myOffers.filter((offer) => offer.toStateId === focusId).length;
  const myTreaties = (treaties ?? []).filter((treaty) => involves(treaty, focusId, ['stateAId', 'stateBId'])).length;
  return [
    { key: 'reputation', label: 'Reputacija', value: String(Math.round(Number(focusState?.reputation ?? 0))), hint: 'ugled u svijetu', tone: 'gold' },
    { key: 'friends', label: 'Prijatelji', value: String(friends), hint: 'odnos +15 i vise', tone: 'green' },
    { key: 'enemies', label: 'Neprijatelji', value: String(enemies), hint: 'odnos -15 i manje', tone: enemies > 0 ? 'red' : 'neutral' },
    { key: 'treaties', label: 'Sporazumi', value: String(myTreaties), hint: 'aktivni', tone: 'blue' },
    { key: 'offers', label: 'Ponude', value: String(myOffers.length), hint: incoming > 0 ? `${incoming} ceka moj odgovor` : 'na cekanju', tone: incoming > 0 ? 'gold' : 'neutral' }
  ];
}

const MINISTRY_TAB_KEYS = Object.freeze(['states', 'matrix', 'offers', 'treaties', 'events', 'casus']);

function buildMinistryTabs(record) {
  const count = (list) => (list?.length ? list.length : null);
  return [
    { key: 'states', label: 'Drzave' },
    { key: 'matrix', label: 'Matrica' },
    { key: 'offers', label: 'Ponude', badge: count([...(record?.offers ?? []), ...(record?.unifications ?? [])]) },
    { key: 'treaties', label: 'Sporazumi', badge: count(record?.treaties) },
    { key: 'events', label: 'Dogadjaji' },
    { key: 'casus', label: 'Povodi za rat', badge: count(record?.casusBelli) }
  ];
}

function resolveMinistryTab(value) {
  return MINISTRY_TAB_KEYS.includes(value) ? value : 'states';
}

export {
  MINISTRY_TAB_KEYS,
  buildMinistryTabs,
  buildMinistryTiles,
  buildRelationLookup,
  buildStateCards,
  resolveFocusId,
  resolveFocusOptions,
  resolveMinistryTab
};
