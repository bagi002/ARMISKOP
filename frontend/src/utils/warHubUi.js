// Ratni hub (REQ-SW-610): tabovi Aktivni / Mir u toku / Istorija, filter "moji ratovi" u modu sa sjedistima,
// oznake pregovora na kartici rata i bitke sa statusom posljednje runde.

const WAR_HUB_TABS = Object.freeze([
  { key: 'active', label: 'Aktivni' },
  { key: 'peace', label: 'Mir u toku' },
  { key: 'completed', label: 'Istorija' }
]);

// Prijetnje (REQ-SW-1441) postoje samo za igrača sa državom; dok u partiji nema rata, ekran se otvara na njima.
const THREATS_TAB = 'threats';

function resolveDefaultWarTab(wars, { hasThreats = false } = {}) {
  return hasThreats && !(wars ?? []).some((war) => war.status === 'active') ? THREATS_TAB : 'active';
}

function resolveWarHubTab(value, { hasThreats = false, fallback = 'active' } = {}) {
  return WAR_HUB_TABS.some((tab) => tab.key === value) || (hasThreats && value === THREATS_TAB) ? value : fallback;
}

function isPeaceWar(war) {
  return war.status === 'active' && Number(war.openNegotiationCount) > 0;
}

function matchesHubTab(war, tab) {
  if (tab === 'peace') return isPeaceWar(war);
  return war.status === tab;
}

// Rat je moj kada u njemu ucestvuje (ili je ucestvovala) neka od mojih drzava.
function isMyWar(war, ownedStateIds) {
  return (war.participants ?? []).some((participant) => ownedStateIds.has(Number(participant.stateId)));
}

function scopeWars(wars, { mineOnly = false, ownedStateIds = new Set() } = {}) {
  return mineOnly ? (wars ?? []).filter((war) => isMyWar(war, ownedStateIds)) : wars ?? [];
}

// Oznaka "Moj rat" na kartici kada se gledaju svi ratovi.
function markMyWars(wars, ownedStateIds) {
  return (wars ?? []).map((war) => ({ ...war, isMine: isMyWar(war, ownedStateIds) }));
}

function buildWarHubTabs(wars) {
  return WAR_HUB_TABS.map((tab) => {
    const count = (wars ?? []).filter((war) => matchesHubTab(war, tab.key)).length;
    return { ...tab, badge: count, alert: null };
  });
}

// Pokazatelji za izabrani skup ratova (svi u GM-u, moji u SP/MP).
function summarizeWarHub(wars) {
  const list = wars ?? [];
  return {
    activeWars: list.filter((war) => war.status === 'active').length,
    peaceWars: list.filter(isPeaceWar).length,
    activeBattles: list.reduce((sum, war) => sum + (Number(war.activeBattleCount) || 0), 0),
    totalLostQuantity: list.reduce((sum, war) => sum + (Number(war.totalLostQuantity) || 0), 0)
  };
}

// Oznake kartice rata: pregovori u toku i da li cekaju mene.
function describeWarPeace(war, playerId = null) {
  const count = Number(war.openNegotiationCount) || 0;
  if (!count) return null;
  const awaitingMe = playerId !== null && (war.peaceAwaitingPlayerIds ?? []).includes(Number(playerId));
  return { label: count > 1 ? `Pregovori o miru (${count})` : 'Pregovor o miru u toku', awaitingMe };
}

// Status posljednje runde bitke; pomeraj fronta se ne prikazuje jer bitka (dodir jedinica) front ne pomera.
function describeLastRound(battle, formatTerritory = (value) => `${value} km²`) {
  const round = battle?.lastRound;
  if (!round) return battle?.status === 'active' ? 'Prva runda još nije odigrana' : null;
  return `Runda ${round.roundNumber} odigrana`;
}

// Bitke rata u jednom tabu: aktivne prve; u SP/MP bitke mojih drzava na vrhu svake grupe.
function orderWarBattles(activeBattles, completedBattles, ownedStateIds = null) {
  const mine = (battle) => Boolean(ownedStateIds) && (ownedStateIds.has(Number(battle.attackerStateId)) || ownedStateIds.has(Number(battle.defenderStateId)));
  const byMine = (list) => [...list].sort((left, right) => Number(mine(right)) - Number(mine(left)));
  return [...byMine(activeBattles ?? []), ...byMine(completedBattles ?? [])].map((battle) => ({ ...battle, isMine: mine(battle) }));
}

export {
  THREATS_TAB,
  WAR_HUB_TABS,
  buildWarHubTabs,
  describeLastRound,
  describeWarPeace,
  isMyWar,
  isPeaceWar,
  markMyWars,
  matchesHubTab,
  orderWarBattles,
  resolveDefaultWarTab,
  resolveWarHubTab,
  scopeWars,
  summarizeWarHub
};
