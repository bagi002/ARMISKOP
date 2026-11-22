import { TOUR } from '../tutorialTargets.js';

const MILITARY_PLAY = Object.freeze([
  {
    id: 'nav-my-armies',
    title: 'Moje vojske',
    body: 'Precica na vojske pod tvojom komandom: organizacija, naoruzanje i spremnost.',
    target: TOUR.nav('my-armies'),
    routeSuffix: '/armies?mine=1',
    placement: 'right',
    profiles: 'play',
    ensureRail: true
  },
  {
    id: 'page-armies',
    title: 'Vojske',
    body: 'Lista i stablo jedinica. Otvori vojsku za detalj, kupovinu naoruzanja i raspored.',
    target: TOUR.pageArmies,
    routeSuffix: '/armies?mine=1',
    placement: 'top',
    profiles: 'play'
  }
]);

const MILITARY_FULL = Object.freeze([
  {
    id: 'nav-armies-gm',
    title: 'Vojske',
    body: 'Sve vojske u partiji. GM moze otvoriti i urediti bilo koju formaciju.',
    target: TOUR.nav('armies'),
    routeSuffix: '/armies',
    placement: 'right',
    profiles: 'full',
    ensureRail: true
  },
  {
    id: 'page-armies-gm',
    title: 'Ekran vojski',
    body: 'Pregled formacija po drzavama. Klik vodi u stablo i detalj jedinice.',
    target: TOUR.pageArmies,
    routeSuffix: '/armies',
    placement: 'top',
    profiles: 'full'
  }
]);

const MILITARY_SHARED = Object.freeze([
  {
    id: 'nav-market',
    title: 'Vojni market',
    body: 'Nabavka naoruzanja: ponude, tenderi i ugovori sa kompanijama.',
    target: TOUR.nav('market'),
    routeSuffix: '/market',
    placement: 'right',
    profiles: 'any',
    ensureRail: true
  },
  {
    id: 'page-market',
    title: 'Ekran marketa',
    body: 'Kartice ponuda i ugovora. Izaberi kupca (drzavu) pa pregovaraj ili potpisi nabavku.',
    target: TOUR.pageMarket,
    routeSuffix: '/market',
    placement: 'top',
    profiles: 'any'
  },
  {
    id: 'nav-wars',
    title: 'Ratovi i bitke',
    body: 'Aktivni i zavrseni ratovi, bitke i pregovori o miru.',
    target: TOUR.nav('wars'),
    routeSuffix: '/wars',
    placement: 'right',
    profiles: 'any',
    ensureRail: true
  },
  {
    id: 'page-wars',
    title: 'Ekran ratova',
    body: 'Lista ratova sa filterima. Otvori rat za strane, bitke i mirovne pregovore.',
    target: TOUR.pageWars,
    routeSuffix: '/wars',
    placement: 'top',
    profiles: 'any'
  }
]);

export { MILITARY_PLAY, MILITARY_FULL, MILITARY_SHARED };
