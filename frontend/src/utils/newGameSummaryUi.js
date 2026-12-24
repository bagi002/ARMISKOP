import { listPlayableSlots } from '../../../shared/game/confederationPlay.js';
import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';
import { isValidStartYear } from '../../../shared/game/index.js';
import { suggestGameName } from './newGameName.js';
import { resolveGameMode } from './gameModeUi.js';

// Završni pregled nove igre (REQ-SW-961): isti naziv, godina i dodjela kao u zahtjevu koji se šalje
// (buildWizardPayload): prazno ime postaje predloženo ime, a države bez igrača vode njihove vlade.

function slotLabel(slot) {
  if (slot.kind === 'confederation') return `${slot.name} (konfederacija)`;
  if (slot.kind === 'member') return `${slot.name} · ${slot.confederationName}`;
  return slot.name;
}

function buildWizardSummary(wizard) {
  const template = wizard.template;
  const capabilities = resolveModeCapabilities(wizard.mode);
  const year = Number(wizard.startYear);
  const slots = listPlayableSlots(template);
  const players = capabilities.usesSeats
    ? wizard.players.map((player, index) => ({
      key: index,
      name: player.name.trim() || `Igrač ${index + 1}`,
      color: player.color,
      states: slots.filter((slot) => wizard.control?.[slot.key] === index).map(slotLabel)
    }))
    : [];
  return {
    modeTitle: resolveGameMode(wizard.mode)?.title ?? '',
    isSingle: capabilities.maxPlayers === 1,
    scenarioName: template?.name ?? '',
    name: wizard.name.trim() || suggestGameName(wizard),
    startYear: isValidStartYear(year) ? String(year) : '',
    players
  };
}

export { buildWizardSummary };
