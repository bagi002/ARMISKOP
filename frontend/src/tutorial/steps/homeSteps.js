import { TOUR } from '../tutorialTargets.js';
import { describeMapKey, describeNavShortcuts } from '../tutorialCopy.js';

const HOME = Object.freeze({ routeSuffix: '' });

// Uvod prati okvir partije iz REQ-SW-953/954 (REQ-SW-1090): HUD, država, lijeva navigacija, Središte i kontrola poteza.
const SHARED_INTRO = Object.freeze([
  {
    id: 'welcome',
    title: 'Dobrodošao u komandu',
    body: 'Kratak obilazak pokazuje gdje je šta u partiji. Ništa se ne izvršava umjesto tebe. Obilazak možeš preskočiti u svakom trenutku i ponovo otvoriti iz Pauza → Tutorijal.',
    target: TOUR.hq,
    ...HOME,
    placement: 'bottom',
    profiles: 'any'
  },
  {
    id: 'hud',
    title: 'Gornji HUD',
    body: 'Isti je na svakom ekranu: partija i način igre, država, potez i datum, budžet. Desno su depeše, Pauza (Esc) i kontrola poteza.',
    target: TOUR.hud,
    ...HOME,
    placement: 'bottom',
    profiles: 'any'
  },
  {
    id: 'hud-state',
    title: 'Država koju vodiš',
    body: 'Polje države vodi na njenu stranicu. Ako vodiš više država, ovdje biraš jednu; po njoj se računaju budžet u HUD-u i stavka „Moja država“.',
    target: TOUR.hudState,
    ...HOME,
    placement: 'bottom',
    profiles: 'play'
  },
  {
    id: 'rail',
    title: 'Komandni meni',
    body: ({ shortcutMode }) => `Gore su Središte, Mapa, Država, Vojska i Svijet. Druga traka pokazuje odredišta izabranog ulaza. ${describeNavShortcuts(shortcutMode)}`,
    target: TOUR.rail,
    ...HOME,
    placement: 'bottom',
    profiles: 'play'
  },
  {
    id: 'rail-gm',
    title: 'Lijeva navigacija',
    body: ({ shortcutMode }) => `Grupe vode na sve ekrane partije, a najčešći su na vrhu. Sklopljena traka pokazuje samo ikone. ${describeNavShortcuts(shortcutMode)}`,
    target: TOUR.rail,
    ...HOME,
    placement: 'right',
    profiles: 'full',
    ensureRail: true
  },
  {
    id: 'hq-hero',
    title: 'Središte',
    body: 'Početni ekran partije. Naslov je ime države koju vodiš, uz budžet poslije obračuna kada je poznat i linkove na ostale tvoje države.',
    target: TOUR.hqHero,
    ...HOME,
    placement: 'bottom',
    profiles: 'play'
  },
  {
    id: 'hq-hero-gm',
    title: 'Središte',
    body: 'Početni ekran partije. Game master ovdje vidi stanje svijeta, vijesti i kartu cijele partije.',
    target: TOUR.hqHero,
    ...HOME,
    placement: 'bottom',
    profiles: 'full'
  },
  {
    id: 'end-turn',
    title: 'Kontrola poteza',
    body: 'Uvijek je krajnje desno u HUD-u. U samostalnoj igri je „Završi potez“, a u mrežnoj „Spreman za potez“ dok se ne skupe svi. Potez obračunava tri mjeseca. Dok učiš, ne moraš je pritiskati.',
    target: TOUR.endTurn,
    ...HOME,
    placement: 'bottom',
    profiles: 'any'
  }
]);

const PLAY_HQ = Object.freeze([
  {
    id: 'hq-my-state',
    title: 'Za ovaj potez',
    body: 'Odluke, predlozi za tvoj pristanak, diplomatske ponude, ponude mira i aktivni ratovi. Svaki red otvara baš tu stavku. Ako vodiš više država, uz stavku piše na koju se odnosi.',
    target: TOUR.hqMyState,
    ...HOME,
    placement: 'right',
    profiles: 'play'
  },
  {
    id: 'hq-feed',
    title: 'Šta se promijenilo kod mene',
    body: 'Najviše dva događaja tvoje države; klik vodi na mjesto događaja. Kasa, stanovništvo, vojna snaga i odnos sa susjedima su u „Stanje države“, sa razlikom od prošlog poteza. Sve ostalo je u „Izvještaj poteza“ i „Otvori hroniku“.',
    target: TOUR.hqFeed,
    ...HOME,
    placement: 'top',
    profiles: 'play'
  },
  {
    id: 'hq-map',
    title: 'Karta',
    body: ({ shortcutMode }) => `Sažeta karta države koju vodiš. Jedinice, bitke i naredbe su na punoj mapi: „Otvori mapu“${describeMapKey(shortcutMode)}.`,
    target: TOUR.hqMap,
    ...HOME,
    placement: 'left',
    profiles: 'play'
  }
]);

const FULL_HQ = Object.freeze([
  {
    id: 'hq-tiles',
    title: 'Stanje svijeta',
    body: 'Zbir budžeta, prihoda, vojske i teritorije svih država.',
    target: TOUR.hqTiles,
    ...HOME,
    placement: 'bottom',
    profiles: 'full'
  },
  {
    id: 'hq-feed-gm',
    title: 'Od prošlog poteza',
    body: 'Naslovi vijesti poslije obračuna, a ispod njih globalne top liste.',
    target: TOUR.hqFeed,
    ...HOME,
    placement: 'right',
    profiles: 'full'
  },
  {
    id: 'hq-map-gm',
    title: 'Karta',
    body: ({ shortcutMode }) => `Cijela mapa partije u malom. Punu mapu otvara „Otvori mapu“${describeMapKey(shortcutMode)}.`,
    target: TOUR.hqMap,
    ...HOME,
    placement: 'left',
    profiles: 'full'
  }
]);

export { HOME, SHARED_INTRO, PLAY_HQ, FULL_HQ };
