import { resolveModeCapabilities } from './gameModes.js';

// Ko upravlja kojom drzavom pri kreiranju partije iz mape (REQ-SW-579). Isto pravilo koriste frontend i backend.
// Vrijednost po drzavi sablona: indeks igraca (0..n-1), 'ai' (AI vlada) ili 'manual' (GM rucno, samo u GM modu).
const STATE_CONTROL = Object.freeze({ AI: 'ai', MANUAL: 'manual' });

function isPlayerIndex(value, playerCount) {
  return Number.isInteger(value) && value >= 0 && value < playerCount;
}

// Pocetna dodjela: GM sve rucno; GM multiplayer redom po igracima; SP prva drzava igracu; MP po jedna drzava igracu, ostalo AI.
function defaultStateControl(mode, stateCount, playerCount) {
  const capabilities = resolveModeCapabilities(mode);
  if (!capabilities.usesSeats) return Array.from({ length: stateCount }, () => STATE_CONTROL.MANUAL);
  return Array.from({ length: stateCount }, (_value, index) => {
    if (capabilities.everyStateNeedsPlayer) return playerCount > 0 ? index % playerCount : STATE_CONTROL.AI;
    return index < playerCount ? index : STATE_CONTROL.AI;
  });
}

// Vraca '' kada je dodjela ispravna ili poruku greske; names su imena drzava za poruke.
function validateStateControl(mode, { control, playerCount, names = [] }) {
  const capabilities = resolveModeCapabilities(mode);
  const label = (index) => `Država "${names[index] ?? index + 1}"`;
  if (!Array.isArray(control) || control.length === 0) return 'Mapa nema država za dodjelu.';
  if (!capabilities.usesSeats) {
    const bad = control.findIndex((value) => value !== STATE_CONTROL.MANUAL && value !== STATE_CONTROL.AI);
    return bad === -1 ? '' : `${label(bad)}: u GM modu država je ručna (GM) ili Vlada države.`;
  }
  if (playerCount < capabilities.minPlayers || playerCount > capabilities.maxPlayers) {
    const range = capabilities.minPlayers === capabilities.maxPlayers ? `tačno ${capabilities.minPlayers}` : `${capabilities.minPlayers}-${capabilities.maxPlayers}`;
    return `Ovaj mod igre traži ${range} igrača.`;
  }
  for (let index = 0; index < control.length; index += 1) {
    const value = control[index];
    if (value === STATE_CONTROL.AI) {
      if (!capabilities.aiStatesWithoutPlayer) return `${label(index)} mora imati igrača (u ovom modu sve države vode igrači).`;
    } else if (!isPlayerIndex(value, playerCount)) {
      return `${label(index)} nema ispravnog vlasnika.`;
    }
  }
  for (let player = 0; player < playerCount; player += 1) {
    const owned = control.filter((value) => value === player).length;
    if (owned === 0) return `Igrač ${player + 1} nema nijednu državu.`;
    if (capabilities.maxStatesPerPlayer && owned > capabilities.maxStatesPerPlayer) {
      return `U ovom modu igrač vodi tačno ${capabilities.maxStatesPerPlayer} državu.`;
    }
  }
  return '';
}

// Indeks igraca po drzavi za kreiranje; AI i rucna drzava nemaju igraca (null).
function toStatePlayerIndexes(control) {
  return control.map((value) => (Number.isInteger(value) ? value : null));
}

export { STATE_CONTROL, defaultStateControl, toStatePlayerIndexes, validateStateControl };
