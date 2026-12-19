import { TOUR } from '../tutorialTargets.js';

const HOME = Object.freeze({ routeSuffix: '' });

const SHARED_INTRO = Object.freeze([
  {
    id: 'welcome',
    title: 'Dobrodošao u komandu',
    body: 'Ovaj kratki obilazak pokazuje gdje je šta u partiji. Ništa se ne izvršava umjesto tebe — samo orijentacija. Dalje / Nazad / Preskoči u svakom trenutku.',
    target: TOUR.hq,
    ...HOME,
    placement: 'bottom',
    profiles: 'any'
  },
  {
    id: 'hud',
    title: 'Gornji HUD',
    body: 'Ovdje su partija, država koju vodiš, datum, potez i budžet. Desno su depeše, Pauza (Esc) i kontrola poteza.',
    target: TOUR.hud,
    ...HOME,
    placement: 'bottom',
    profiles: 'any'
  },
  {
    id: 'rail',
    title: 'Komandna traka',
    body: 'Lijevi meni vodi na sve ekrane partije, a najčešći su na vrhu. Brojevi 1–9 i tipka M su prečice. Sklopljena traka pokazuje samo ikone.',
    target: TOUR.rail,
    ...HOME,
    placement: 'right',
    profiles: 'any',
    ensureRail: true
  },
  {
    id: 'hq-hero',
    title: 'Središte',
    body: 'Početna partije. Naslov je država koju vodiš; ispod su zadaci, vijesti i karta. GM ovdje vidi stanje svijeta.',
    target: TOUR.hqHero,
    ...HOME,
    placement: 'bottom',
    profiles: 'any'
  },
  {
    id: 'end-turn',
    title: 'Potez',
    body: 'Kontrola poteza je uvijek ovdje, na svakom ekranu. Potez obračunava tri mjeseca: ekonomiju, kretanje, bitke i odluke. Kad ima više igrača, kreće kad su svi spremni. Dok učiš, ne moraš je pritiskati.',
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
    body: 'Ovdje su odluke, predlozi, diplomatske ponude, ponude mira i aktivni ratovi. Svaki red otvara baš tu stavku. Ako vodiš više država, uz stavku piše na koju se odnosi.',
    target: TOUR.hqMyState,
    ...HOME,
    placement: 'right',
    profiles: 'play'
  },
  {
    id: 'hq-feed',
    title: 'Od prošlog poteza',
    body: 'Naslovi vijesti poslije obračuna. Cijelo izdanje otvara dugme „Otvori hroniku“.',
    target: TOUR.hqFeed,
    ...HOME,
    placement: 'top',
    profiles: 'play'
  },
  {
    id: 'hq-map',
    title: 'Karta',
    body: 'Sažeta karta države koju vodiš. Jedinice, bitke i naredbe su na punoj mapi: „Otvori mapu“ ili tipka M.',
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
    body: 'Cijela mapa partije u malom. „Otvori mapu“ vodi na punu mapu.',
    target: TOUR.hqMap,
    ...HOME,
    placement: 'left',
    profiles: 'full'
  }
]);

export { HOME, SHARED_INTRO, PLAY_HQ, FULL_HQ };
