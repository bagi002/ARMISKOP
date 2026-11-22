import { layoutKey } from '../map/layoutEntries.js';
import { resolveModeCapabilities } from './gameModes.js';
import { STATE_CONTROL } from './stateControl.js';

// Izbor konfederacije ili jedne republike pri kreiranju (REQ-SW-612). Slotovi: s0 = KF/drzava, s0m2 = clanica.
// U SP/MP igrac koji vodi KF moze jednom u partiji preuzeti AI republiku (KF prelazi na AI).

function isPlayerIndex(value, playerCount) {
  return Number.isInteger(value) && value >= 0 && value < playerCount;
}

function parseControlValue(raw, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (raw === STATE_CONTROL.AI || raw === STATE_CONTROL.MANUAL) return raw;
  const asNumber = Number(raw);
  return Number.isInteger(asNumber) ? asNumber : raw;
}

// Kartice za wizard: KF, svaka republika, i obicne drzave.
function listPlayableSlots(template) {
  const slots = [];
  (template?.states ?? []).forEach((state, stateIndex) => {
    const members = state.type === 'confederation' ? (state.memberStates ?? []) : [];
    if (members.length) {
      slots.push({
        key: layoutKey(stateIndex),
        kind: 'confederation',
        stateIndex,
        memberIndex: null,
        name: state.name,
        label: state.name,
        color: state.color ?? null,
        territoryKm2: members.reduce((sum, member) => sum + (Number(member.territoryKm2) || 0), 0),
        startingBudgetEur: state.startingBudgetEur,
        memberCount: members.length,
        hint: 'Vodis konfederaciju; republike vodi AI'
      });
      members.forEach((member, memberIndex) => {
        slots.push({
          key: layoutKey(stateIndex, memberIndex),
          kind: 'member',
          stateIndex,
          memberIndex,
          name: member.name,
          label: member.name,
          color: member.color ?? state.color ?? null,
          territoryKm2: member.territoryKm2,
          startingBudgetEur: member.startingBudgetEur,
          confederationName: state.name,
          hint: `Vodis republiku; ${state.name} i ostale clanice vodi AI`
        });
      });
      return;
    }
    slots.push({
      key: layoutKey(stateIndex),
      kind: 'state',
      stateIndex,
      memberIndex: null,
      name: state.name,
      label: state.name,
      color: state.color ?? null,
      territoryKm2: state.territoryKm2,
      startingBudgetEur: state.startingBudgetEur,
      hint: null
    });
  });
  return slots;
}

function listOwnershipKeys(template) {
  return listPlayableSlots(template).map((slot) => slot.key);
}

// Podrazumijevano: prvi slot (KF ako postoji) igracu 0 u SP; u MP redom po igracima samo top-level sN.
function defaultOwnershipControl(mode, template, playerCount) {
  const capabilities = resolveModeCapabilities(mode);
  const keys = listOwnershipKeys(template);
  const ownership = Object.fromEntries(keys.map((key) => [key, capabilities.usesSeats ? STATE_CONTROL.AI : STATE_CONTROL.MANUAL]));
  if (!capabilities.usesSeats) return ownership;
  const topKeys = (template?.states ?? []).map((_state, index) => layoutKey(index));
  if (capabilities.everyStateNeedsPlayer) {
    topKeys.forEach((key, index) => {
      ownership[key] = playerCount > 0 ? index % playerCount : STATE_CONTROL.AI;
    });
    return ownership;
  }
  // SP / MP: prvih playerCount top-slotova (KF prije republika u listi slotova = s0, s1, ...).
  topKeys.forEach((key, index) => {
    ownership[key] = index < playerCount ? index : STATE_CONTROL.AI;
  });
  return ownership;
}

// Single player: jedan slot igracu, ostalo AI.
function chooseSingleOwnership(template, slotKey) {
  const ownership = Object.fromEntries(listOwnershipKeys(template).map((key) => [key, STATE_CONTROL.AI]));
  if (Object.prototype.hasOwnProperty.call(ownership, slotKey)) ownership[slotKey] = 0;
  return ownership;
}

function validateOwnershipControl(mode, { ownership, playerCount, template }) {
  const capabilities = resolveModeCapabilities(mode);
  const slots = listPlayableSlots(template);
  const keys = new Set(slots.map((slot) => slot.key));
  if (!ownership || typeof ownership !== 'object') return 'Dodjela drzava je neispravna.';
  for (const key of Object.keys(ownership)) {
    if (!keys.has(key)) return `Nepoznat slot drzave "${key}".`;
  }
  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(ownership, key)) return `Nedostaje dodjela za "${key}".`;
  }
  if (!capabilities.usesSeats) {
    const bad = slots.find((slot) => {
      const value = ownership[slot.key];
      return value !== STATE_CONTROL.MANUAL && value !== STATE_CONTROL.AI;
    });
    return bad ? `Drzava "${bad.name}": u GM modu je rucna (GM) ili Full AI.` : '';
  }
  if (playerCount < capabilities.minPlayers || playerCount > capabilities.maxPlayers) {
    const range = capabilities.minPlayers === capabilities.maxPlayers ? `tacno ${capabilities.minPlayers}` : `${capabilities.minPlayers}-${capabilities.maxPlayers}`;
    return `Ovaj mod igre trazi ${range} igraca.`;
  }
  // Isti igrac ne smije voditi i KF i republiku; KF i clanica se ne daju istom bloku kao "oba igracu".
  for (const [stateIndex, state] of (template.states ?? []).entries()) {
    if (state.type !== 'confederation') continue;
    const topKey = layoutKey(stateIndex);
    const topValue = ownership[topKey];
    const memberSlots = (state.memberStates ?? []).map((_member, memberIndex) => layoutKey(stateIndex, memberIndex));
    if (isPlayerIndex(topValue, playerCount)) {
      const taken = memberSlots.find((key) => isPlayerIndex(ownership[key], playerCount));
      if (taken) return `Kada vodis konfederaciju "${state.name}", republike vodi AI (ne i igrac).`;
    }
  }
  for (const slot of slots) {
    const value = ownership[slot.key];
    if (value === STATE_CONTROL.AI) {
      if (slot.kind === 'state' && capabilities.everyStateNeedsPlayer) {
        return `Drzava "${slot.name}" mora imati igraca (u ovom modu nema AI drzava).`;
      }
      if (slot.kind === 'confederation' && capabilities.everyStateNeedsPlayer) {
        return `Konfederacija "${slot.name}" mora imati igraca (u ovom modu nema AI drzava).`;
      }
      continue;
    }
    if (value === STATE_CONTROL.MANUAL) return `Drzava "${slot.name}" nema ispravnog vlasnika.`;
    if (!isPlayerIndex(value, playerCount)) return `Drzava "${slot.name}" nema ispravnog vlasnika.`;
  }
  for (let player = 0; player < playerCount; player += 1) {
    const owned = slots.filter((slot) => ownership[slot.key] === player);
    if (owned.length === 0) return `Igrac ${player + 1} nema nijednu drzavu.`;
    if (capabilities.maxStatesPerPlayer && owned.length > capabilities.maxStatesPerPlayer) {
      return `U ovom modu igrac vodi tacno ${capabilities.maxStatesPerPlayer} drzavu.`;
    }
  }
  return '';
}

// ownershipByKey: layoutKey -> playerIndex | null (AI/manual = null za kreiranje sjedista).
function toOwnershipPlayerIndexes(ownership) {
  return Object.fromEntries(Object.entries(ownership ?? {}).map(([key, value]) => [
    key,
    Number.isInteger(value) ? value : null
  ]));
}

function modesAllowConfederationTakeover(mode) {
  return mode === 'single_player' || mode === 'multiplayer';
}

export {
  chooseSingleOwnership,
  defaultOwnershipControl,
  listOwnershipKeys,
  listPlayableSlots,
  modesAllowConfederationTakeover,
  parseControlValue,
  toOwnershipPlayerIndexes,
  validateOwnershipControl
};
