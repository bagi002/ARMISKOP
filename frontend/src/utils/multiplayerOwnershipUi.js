import { normalizeGameMode, resolveModeCapabilities } from '../../../shared/game/gameModes.js';

function buildOwnership(simulation) {
  const confederationOf = new Map();
  for (const state of simulation.states ?? []) {
    if (state.confederationId !== null && state.confederationId !== undefined) {
      confederationOf.set(Number(state.id), Number(state.confederationId));
    }
  }
  return {
    name: simulation.name ?? '',
    mode: normalizeGameMode(simulation.mode),
    stateNames: new Map((simulation.states ?? []).map((state) => [Number(state.id), state.name])),
    players: simulation.players ?? [],
    stateOwners: new Map((simulation.states ?? []).map((state) => [Number(state.id), state.playerId ?? null])),
    armyStates: new Map((simulation.armies ?? []).map((army) => [Number(army.id), Number(army.stateId)])),
    confederationOf
  };
}

// Sposobnosti partije za UI (REQ-SW-573): komponente pitaju sposobnost, nikad ime moda.
// gm_seat je prikljucak za US-12: GM alate dobija samo igrac oznacen kao GM.
function resolvePlayCapabilities(mode, player = null) {
  const capabilities = resolveModeCapabilities(mode);
  return {
    usesSeats: capabilities.usesSeats,
    canUseGmTools: capabilities.gmTools === 'all' || (capabilities.gmTools === 'gm_seat' && Boolean(player?.isGm)),
    usesReadyTurn: capabilities.turnTrigger === 'ready',
    // Jedno sjediste (Single player, REQ-SW-580): igrac se bira automatski, bez pickera i bez pilula spremnosti.
    autoSeat: capabilities.usesSeats && capabilities.maxPlayers === 1
  };
}

// Predikati vlasnistva: bez sjedista (GM) sve je moje; sa sjedistem samo drzave izabranog igraca.
function buildOwnershipPredicates(ownership, player) {
  const capabilities = resolveModeCapabilities(ownership.mode);
  if (!capabilities.usesSeats) {
    return {
      ownsState: () => true, ownsCityState: () => true, isMemberOfConfederation: () => true,
      ownsArmy: () => true, isForeignArmy: () => false,
      ownedByOtherPlayer: () => false, isAiState: () => false, stateOwner: () => null
    };
  }
  const ownsState = (stateId) => Boolean(player) && ownership.stateOwners.get(Number(stateId)) === player.id;
  // Gradovi clanica su i "moji" kada igrac vodi konfederaciju (REQ-SW-542 / Moji gradovi).
  const ownsCityState = (stateId) => {
    if (ownsState(stateId)) return true;
    const confederationId = ownership.confederationOf?.get(Number(stateId));
    return confederationId !== undefined && ownsState(confederationId);
  };
  // Obrnuto: igrac clanice smije citati stranicu/budzet roditeljske KF (REQ-SW-651).
  const isMemberOfConfederation = (confederationId) => {
    const kf = Number(confederationId);
    if (!Number.isInteger(kf) || kf <= 0 || !player) return false;
    for (const [memberId, parentId] of ownership.confederationOf ?? []) {
      if (Number(parentId) === kf && ownsState(memberId)) return true;
    }
    return false;
  };
  return {
    ownsState,
    ownsCityState,
    isMemberOfConfederation,
    ownsArmy: (armyId) => ownsState(ownership.armyStates.get(Number(armyId))),
    // Tudja vojska samo kada je poznata; nova vojska iz ovog poteza jos nije u mapi, pa odlucuje backend.
    isForeignArmy: (armyId) => ownership.armyStates.has(Number(armyId)) && !ownsState(ownership.armyStates.get(Number(armyId))),
    // Drzava bez igraca u modu sa AI drzavama je AI drzava (REQ-SW-574); ona nije "drugi igrac".
    isAiState: (stateId) => capabilities.aiStatesWithoutPlayer
      && ownership.stateOwners.has(Number(stateId)) && ownership.stateOwners.get(Number(stateId)) === null,
    // Igrac koji vodi drzavu (ime i boja za cip vlasnika, REQ-SW-581) ili null za AI drzavu.
    stateOwner: (stateId) => {
      const ownerId = ownership.stateOwners.get(Number(stateId)) ?? null;
      return ownerId === null ? null : ownership.players.find((entry) => entry.id === ownerId) ?? null;
    },
    ownedByOtherPlayer: (stateId) => {
      const ownerId = ownership.stateOwners.get(Number(stateId)) ?? null;
      return ownerId !== null && ownerId !== player?.id;
    }
  };
}

// Drzave igraca sa imenom (traka "Igras kao <drzava>" i HUD "Moja drzava").
function listOwnedStates(ownership, player) {
  if (!player || !ownership?.stateOwners) return [];
  return [...ownership.stateOwners.entries()].filter(([, ownerId]) => ownerId === player.id)
    .map(([id]) => ({ id, name: ownership.stateNames?.get(id) ?? `Država ${id}` }));
}

// Single player: jedino sjediste se bira samo; vraca id igraca ili null kada nije potrebno.
function resolveAutoSeat(capabilities, players, currentSeat) {
  if (!capabilities.autoSeat || !players?.length) return null;
  return players.some((player) => player.id === currentSeat) ? null : players[0].id;
}

// Legenda vlasnika na mapi (REQ-SW-582): igraci u svojim bojama; "AI drzave" samo kada showAiStates (GM, REQ-SW-604).
function buildOwnerLegend({ usesSeats, players = [], hasAiStates = false, playerId = null, showAiStates = true }) {
  if (!usesSeats) return [];
  const entries = players.map((player) => ({
    key: `player-${player.id}`, label: player.id === playerId ? `${player.name} (ti)` : player.name, color: player.color ?? null, tone: 'neutral'
  }));
  return hasAiStates && showAiStates ? [...entries, { key: 'ai', label: 'AI države', color: null, tone: 'ai' }] : entries;
}

function playerName(players, playerId) {
  return players.find((player) => player.id === playerId)?.name ?? 'Nepoznat igrač';
}

const PROPOSAL_STATUS_LABELS = {
  pending: 'Čeka odgovor',
  accepted: 'Prihvaćen',
  rejected: 'Odbijen',
  failed: 'Nije izvršen',
  cancelled: 'Povučen'
};

// Ko jos treba da odgovori: igraci po imenu; AI oznaka samo u GM (REQ-SW-604).
function describeProposalWaiting(proposal, players, { showAiLabels = true } = {}) {
  const waiting = proposal.requiredPlayerIds.filter((id) => !proposal.approvedPlayerIds.includes(id));
  const aiWaiting = (proposal.requiredAiStates ?? [])
    .filter((state) => !state.approved)
    .map((state) => (showAiLabels ? `${state.name} (AI, sljedeći potez)` : `${state.name} (sljedeći potez)`));
  return [...waiting.map((id) => playerName(players, id)), ...aiWaiting].join(', ');
}

function splitProposals(proposals, playerId) {
  const pending = proposals.filter((proposal) => proposal.status === 'pending');
  return {
    awaitingMe: pending.filter((proposal) => proposal.requiredPlayerIds.includes(playerId) && !proposal.approvedPlayerIds.includes(playerId)),
    mine: pending.filter((proposal) => proposal.proposerPlayerId === playerId),
    recent: proposals.filter((proposal) => proposal.status !== 'pending').slice(0, 5)
  };
}

export {
  PROPOSAL_STATUS_LABELS,
  buildOwnerLegend,
  buildOwnership,
  buildOwnershipPredicates,
  describeProposalWaiting,
  listOwnedStates,
  resolveAutoSeat,
  playerName,
  resolvePlayCapabilities,
  splitProposals
};
