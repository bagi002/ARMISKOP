import { TOUR } from '../tutorialTargets.js';

const PLAY_STATE = Object.freeze([
  {
    id: 'nav-my-state',
    title: 'Moja drzava',
    body: 'Precica na stranicu tvoje drzave: ekonomija, vlada, narod, gradovi, odnosi i vojska na jednom mjestu.',
    target: TOUR.nav('my-state'),
    routeKind: 'ownedState',
    placement: 'right',
    profiles: 'play',
    ensureRail: true
  },
  {
    id: 'page-state',
    title: 'Komanda drzave',
    body: 'Zaglavlje sa budžetom poslije obračuna, teritorijom i gradovima; ispod njega sekcije (Pregled, Ekonomija, Vlada, Narod, Gradovi, Odnosi…). Ovdje se vodi država iz dana u dan.',
    target: TOUR.pageState,
    routeKind: 'ownedState',
    placement: 'top',
    profiles: 'play'
  },
  {
    id: 'page-state-rail',
    title: 'Sekcije drzave',
    body: 'Svaka sekcija je jedan posao. Bedž i uzvičnik označavaju šta čeka tvoju odluku. Alt+broj su prečice unutar države.',
    target: TOUR.pageStateRail,
    routeKind: 'ownedState',
    placement: 'bottom',
    profiles: 'play'
  },
  {
    id: 'nav-my-cities',
    title: 'Moji gradovi',
    body: 'Lista gradova pod tvojom kontrolom: izgradnja, stanovnistvo i lokalna ekonomija.',
    target: TOUR.nav('my-cities'),
    routeSuffix: '/cities?mine=1',
    placement: 'right',
    profiles: 'play',
    ensureRail: true
  },
  {
    id: 'page-cities',
    title: 'Gradovi',
    body: 'Pregled gradova (filter Moji). Iz grada upravljas zgradama, fabrikama u gradu i lokalnim projektima.',
    target: TOUR.pageCities,
    routeSuffix: '/cities?mine=1',
    placement: 'top',
    profiles: 'play'
  }
]);

const FULL_STATE = Object.freeze([
  {
    id: 'nav-states',
    title: 'Drzave',
    body: 'Lista svih drzava u partiji. GM otvara i uredjuje bilo koju; igrac tudju vidi diplomatski.',
    target: TOUR.nav('states'),
    routeSuffix: '/states',
    placement: 'right',
    profiles: 'full',
    ensureRail: true
  },
  {
    id: 'nav-cities-gm',
    title: 'Gradovi',
    body: 'Svi gradovi na mapi. Izaberite grad za detalj izgradnje i stanovnistva.',
    target: TOUR.nav('cities'),
    routeSuffix: '/cities',
    placement: 'right',
    profiles: 'full',
    ensureRail: true
  },
  {
    id: 'page-cities-gm',
    title: 'Ekran gradova',
    body: 'Tabela i filteri gradova cijelog svijeta. Klik otvara dosije grada.',
    target: TOUR.pageCities,
    routeSuffix: '/cities',
    placement: 'top',
    profiles: 'full'
  },
  {
    id: 'nav-factories',
    title: 'Fabrike',
    body: 'Industrija svijeta: kapaciteti, linije i proizvodnja. Dostupno u GM meniju.',
    target: TOUR.nav('factories'),
    routeSuffix: '/factories',
    placement: 'right',
    profiles: 'full',
    ensureRail: true
  },
  {
    id: 'page-factories',
    title: 'Ekran fabrika',
    body: 'Pregled fabrika po drzavama i tipovima. Ovdje se prati industrijska baza.',
    target: TOUR.pageFactories,
    routeSuffix: '/factories',
    placement: 'top',
    profiles: 'full'
  },
  {
    id: 'nav-companies',
    title: 'Kompanije',
    body: 'Proizvodaci naoruzanja i ugovori. GM administrira katalog kompanija.',
    target: TOUR.nav('companies'),
    routeSuffix: '/companies',
    placement: 'right',
    profiles: 'full',
    ensureRail: true
  },
  {
    id: 'page-companies',
    title: 'Ekran kompanija',
    body: 'Kartice kompanija i njihovih proizvoda na trzistu.',
    target: TOUR.pageCompanies,
    routeSuffix: '/companies',
    placement: 'top',
    profiles: 'full'
  }
]);

const EDUCATION = Object.freeze([
  {
    id: 'nav-universities',
    title: 'Univerziteti',
    body: 'Obrazovanje i usmjerenja. Univerziteti hrane kadar inzenjera i dugorocnu snagu drzave.',
    target: TOUR.nav('universities'),
    routeSuffix: '/universities',
    placement: 'right',
    profiles: 'any',
    ensureRail: true
  },
  {
    id: 'page-universities',
    title: 'Ekran univerziteta',
    body: 'Lista univerziteta i usmjerenja. Ulaganja ovdje se vracaju kroz inzenjere i tehnologiju.',
    target: TOUR.pageUniversities,
    routeSuffix: '/universities',
    placement: 'top',
    profiles: 'any'
  },
  {
    id: 'nav-engineers',
    title: 'Inzenjeri',
    body: 'Kadar inzenjera: raspored po projektima, modernizaciji i industriji.',
    target: TOUR.nav('engineers'),
    routeSuffix: '/engineers',
    placement: 'right',
    profiles: 'any',
    ensureRail: true
  },
  {
    id: 'page-engineers',
    title: 'Ekran inzenjera',
    body: 'Tabela inzenjera i detalj odabranog. Bez dovoljno kadra industrija i modernizacija usporavaju.',
    target: TOUR.pageEngineers,
    routeSuffix: '/engineers',
    placement: 'top',
    profiles: 'any'
  }
]);

export { PLAY_STATE, FULL_STATE, EDUCATION };
