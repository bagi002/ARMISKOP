import { normalizeGameMode } from '../../../shared/game/gameModes.js';

// Objasnjenje pravila poteza po modu na Sredistu (REQ-SW-584). Zatvara se jednom i pamti po modu.
// U SP/MP nema "oznake AI" (REQ-SW-604): ostale drzave su zive vlade, bez chipa AI.
const GUIDE_KEY_PREFIX = 'armiskop:mode-guide-dismissed:';

const READY = { key: 'ready', title: 'Spreman', text: '„Spreman” znaci da si zavrsio svoje naredbe. Potez se obracunava kada su svi igraci spremni; dok ceka, spremnost mozes povuci.' };
const END_TURN = { key: 'end-turn', title: 'Zavrsi potez', text: '„Zavrsi potez” (Enter) odmah obracunava tri mjeseca: ekonomiju, kretanje, bitke i odluke ostalih drzava.' };
const BATTLES = { key: 'battles', title: 'Bitke bez modala', text: 'Bitke se obracunavaju same po podrazumijevanim pravilima. Nema prozora za odobravanje runde; rezultat vidis u ratovima i hronici.' };
const PROPOSALS = { key: 'proposals', title: 'Predlozi', text: 'Radnja koja dira drugog igraca (transfer budzeta, mir, ulazak u rat) postaje predlog i izvrsava se tek kada drugi igrac pristane. Predlozi su u traci „Predlozi”.' };
const OTHER_STATES = { key: 'other-states', title: 'Ostale drzave', text: 'Drzave bez igraca vode svoje vlade. Na kraju poteza same odgovaraju na ponude, predloge i ponude mira.' };

const MODE_GUIDES = Object.freeze({
  gm: null,
  gm_multiplayer: { title: 'Kako se igra GM multiplayer', items: [READY, BATTLES, PROPOSALS] },
  single_player: {
    title: 'Kako se igra Single player',
    items: [
      END_TURN,
      BATTLES,
      OTHER_STATES,
      { ...PROPOSALS, text: 'Radnja koja trazi pristanak druge drzave postaje predlog; odgovor stize na kraju poteza.' }
    ]
  },
  multiplayer: { title: 'Kako se igra Multiplayer', items: [READY, BATTLES, PROPOSALS, OTHER_STATES] }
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
