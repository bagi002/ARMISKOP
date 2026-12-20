import { TOUR } from '../tutorialTargets.js';

const PLAY_STATE = Object.freeze([
  {
    id: 'nav-my-state',
    title: 'Moja država',
    body: 'Stranica države koju vodiš: ekonomija, vlada, narod, gradovi, odnosi i vojska na jednom mjestu.',
    target: TOUR.nav('my-state'),
    routeKind: 'ownedState',
    placement: 'right',
    profiles: 'play',
    ensureRail: true
  },
  {
    id: 'page-state',
    title: 'Komanda države',
    body: 'Zaglavlje sa imenom države i stalnim pokazateljima, ispod njega sekcije (Pregled, Ekonomija, Vlada, Narod, Gradovi, Odnosi…). Ovdje se vodi država iz poteza u potez.',
    target: TOUR.pageState,
    routeKind: 'ownedState',
    placement: 'top',
    profiles: 'play'
  },
  {
    id: 'page-state-rail',
    title: 'Sekcije države',
    body: 'Svaka sekcija je jedan posao. Bedž i uzvičnik označavaju šta čeka tvoju odluku. Alt+broj su prečice unutar države.',
    target: TOUR.pageStateRail,
    routeKind: 'ownedState',
    placement: 'bottom',
    profiles: 'play'
  },
  {
    id: 'nav-my-cities',
    title: 'Moji gradovi',
    body: 'Država → Teritorija otvara gradove izabrane države. U registru Svijet → Gradovi možeš izabrati Moji ili Svi.',
    target: TOUR.nav('my-cities'),
    routeSuffix: '/cities?mine=1',
    placement: 'right',
    profiles: 'play',
    ensureRail: true
  },
  {
    id: 'page-cities',
    title: 'Gradovi',
    body: 'Pregled tvojih gradova. Iz grada upravljaš zgradama, fabrikama u gradu i lokalnim projektima.',
    target: TOUR.pageCities,
    routeSuffix: '/cities?mine=1',
    placement: 'top',
    profiles: 'play'
  }
]);

const FULL_STATE = Object.freeze([
  {
    id: 'nav-states',
    title: 'Države',
    body: 'Spisak svih država u partiji. GM otvara i uređuje bilo koju; igrač tuđu vidi diplomatski.',
    target: TOUR.nav('states'),
    routeSuffix: '/states',
    placement: 'right',
    profiles: 'full',
    ensureRail: true
  },
  {
    id: 'nav-cities-gm',
    title: 'Gradovi',
    body: 'Svi gradovi na mapi. Izaberi grad za detalj izgradnje i stanovništva.',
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
    body: 'Pregled fabrika po državama i tipovima. Ovdje se prati industrijska baza.',
    target: TOUR.pageFactories,
    routeSuffix: '/factories',
    placement: 'top',
    profiles: 'full'
  },
  {
    id: 'nav-companies',
    title: 'Kompanije',
    body: 'Proizvođači naoružanja i ugovori. GM administrira katalog kompanija.',
    target: TOUR.nav('companies'),
    routeSuffix: '/companies',
    placement: 'right',
    profiles: 'full',
    ensureRail: true
  },
  {
    id: 'page-companies',
    title: 'Ekran kompanija',
    body: 'Kartice kompanija i njihovih proizvoda na tržištu.',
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
    body: 'Obrazovanje i usmjerenja. Univerziteti daju kadar inženjera i dugoročnu snagu države.',
    target: TOUR.nav('universities'),
    routeSuffix: '/universities',
    placement: 'right',
    profiles: 'any',
    ensureRail: true
  },
  {
    id: 'page-universities',
    title: 'Ekran univerziteta',
    body: 'Spisak univerziteta i usmjerenja. Ulaganja se vraćaju kroz inženjere i tehnologiju.',
    target: TOUR.pageUniversities,
    routeSuffix: '/universities',
    placement: 'top',
    profiles: 'any'
  },
  {
    id: 'nav-engineers',
    title: 'Inženjeri',
    body: 'Kadar inženjera: raspored po projektima, modernizaciji i industriji.',
    target: TOUR.nav('engineers'),
    routeSuffix: '/engineers',
    placement: 'right',
    profiles: 'any',
    ensureRail: true
  },
  {
    id: 'page-engineers',
    title: 'Ekran inženjera',
    body: 'Tabela inženjera i detalj odabranog. Bez dovoljno kadra industrija i modernizacija usporavaju.',
    target: TOUR.pageEngineers,
    routeSuffix: '/engineers',
    placement: 'top',
    profiles: 'any'
  }
]);

export { PLAY_STATE, FULL_STATE, EDUCATION };
