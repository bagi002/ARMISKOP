import { listPlayableSlots } from '../../../shared/game/confederationPlay.js';
import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';
import { isValidStartYear } from '../../../shared/game/index.js';

// Skraćenica ili „Kraljevina“ ispred imena: „FNR Jugoslavija“ -> „Jugoslavija“, „NR Bosna i Hercegovina“ -> „Bosna i Hercegovina“.
const STATE_PREFIX = /^(?:\p{Lu}{2,5}|Kraljevina)\s+(?=\p{L})/u;
const shortStateName = (name) => String(name ?? '').trim().replace(STATE_PREFIX, '');

// Predlog imena partije (REQ-SW-1460): u Samostalnoj igri država i početna godina, npr. „Jugoslavija 1945“.
// Kad igrača ili država ima više, ostaje ime scenarija.
function suggestGameName({ mode, template, control, startYear }) {
  if (!template) return '';
  const mine = resolveModeCapabilities(mode).maxPlayers === 1 ? listPlayableSlots(template).filter((slot) => control?.[slot.key] === 0) : [];
  if (mine.length !== 1) return template.name ?? '';
  return [shortStateName(mine[0].name), isValidStartYear(Number(startYear)) ? Number(startYear) : null].filter(Boolean).join(' ');
}

export { shortStateName, suggestGameName };
