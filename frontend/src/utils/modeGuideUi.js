import { normalizeGameMode } from '../../../shared/game/gameModes.js';

// Objasnjenje pravila poteza po modu na Sredistu (REQ-SW-584). Zatvara se jednom i pamti po modu.
// U SP/MP nema "oznake AI" (REQ-SW-604): ostale drzave su zive vlade, bez chipa AI.
const GUIDE_KEY_PREFIX = 'armiskop:mode-guide-dismissed:';

const READY = { key: 'ready', title: 'Spreman', text: '„Spreman” znači da si završio svoje naredbe. Potez se obračunava kada su svi igrači spremni; dok čeka, spremnost možeš povući.' };
const END_TURN = { key: 'end-turn', title: 'Završi potez', text: '„Završi potez” (Enter) odmah obračunava tri mjeseca: ekonomiju, kretanje, bitke i odluke ostalih država.' };
const BATTLES = { key: 'battles', title: 'Bitke bez modala', text: 'Bitke se obračunavaju same po podrazumijevanim pravilima. Nema prozora za odobravanje runde; rezultat vidiš u ratovima i hronici.' };
const PROPOSALS = { key: 'proposals', title: 'Predlozi', text: 'Radnja koja dira drugog igrača (transfer budžeta, mir, ulazak u rat) postaje predlog i izvršava se tek kada drugi igrač pristane. Predloge vidiš na Središtu.' };
const OTHER_STATES = { key: 'other-states', title: 'Ostale države', text: 'Države bez igrača vode svoje vlade. Na kraju poteza same odgovaraju na ponude, predloge i ponude mira.' };

const MODE_GUIDES = Object.freeze({
  gm: null,
  gm_multiplayer: { title: 'Kako se igra GM multiplayer', items: [READY, BATTLES, PROPOSALS] },
  single_player: {
    title: 'Kako se igra Samostalna igra',
    items: [
      END_TURN,
      BATTLES,
      OTHER_STATES,
      { ...PROPOSALS, text: 'Radnja koja traži pristanak druge države postaje predlog; odgovor stiže na kraju poteza.' }
    ]
  },
  multiplayer: { title: 'Kako se igra Mrežna igra', items: [READY, BATTLES, PROPOSALS, OTHER_STATES] }
});

function resolveModeGuide(mode) {
  return MODE_GUIDES[normalizeGameMode(mode)] ?? null;
}

function isGuideDismissed(mode) {
  try {
    return globalThis.localStorage?.getItem(`${GUIDE_KEY_PREFIX}${normalizeGameMode(mode)}`) === '1';
  } catch {
    return false;
  }
}

function dismissGuide(mode) {
  try {
    globalThis.localStorage?.setItem(`${GUIDE_KEY_PREFIX}${normalizeGameMode(mode)}`, '1');
  } catch {
    // Bez skladista objasnjenje se zatvara samo do sledeceg otvaranja.
  }
}

export { dismissGuide, isGuideDismissed, resolveModeGuide };
