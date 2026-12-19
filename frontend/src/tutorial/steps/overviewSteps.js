import { TOUR } from '../tutorialTargets.js';

const OVERVIEW_NAV = Object.freeze([
  {
    id: 'nav-map',
    title: 'Mapa',
    body: 'Strategijska mapa teritorija, jedinica i gradova. Ovdje se izdaju naredbe kretanja i vidi tok rata.',
    target: TOUR.nav('map'),
    routeSuffix: '/map',
    placement: 'right',
    profiles: 'any',
    ensureRail: true
  },
  {
    id: 'page-map',
    title: 'Ekran mape',
    body: 'Alati su gore, legenda lijevo, a izabrana država, grad ili jedinica desno. Jedinice vodiš klikom i naredbama; Esc zatvara otvoreni detalj.',
    target: TOUR.pageMap,
    routeSuffix: '/map',
    placement: 'top',
    profiles: 'any'
  },
  {
    id: 'nav-chronicle',
    title: 'Hronika',
    body: 'Novine partije: arhiva izdanja po potezu. Poslije svakog obracuna cesto iskoci najnovije izdanje.',
    target: TOUR.nav('chronicle'),
    routeSuffix: '/chronicle',
    placement: 'right',
    profiles: 'any',
    ensureRail: true
  },
  {
    id: 'page-chronicle',
    title: 'Arhiva hronike',
    body: 'Lijevo su izdanja, desno citas odabrani broj. Koristi je da pratis rat, diplomatiju i ekonomiju kroz vrijeme.',
    target: TOUR.pageChronicle,
    routeSuffix: '/chronicle',
    placement: 'top',
    profiles: 'any'
  },
  {
    id: 'nav-statistics',
    title: 'Statistika',
    body: 'Grafovi i tabele po drzavama, industriji i nacionalnostima — za poredjenje snage i trendova.',
    target: TOUR.nav('statistics'),
    routeSuffix: '/statistics',
    placement: 'right',
    profiles: 'any',
    ensureRail: true
  },
  {
    id: 'page-statistics',
    title: 'Ekran statistike',
    body: 'Kartice i serije kroz poteze. Koristi filtere da uporedis svoje i tudje pokazatelje.',
    target: TOUR.pageStatistics,
    routeSuffix: '/statistics',
    placement: 'top',
    profiles: 'any'
  }
]);

export { OVERVIEW_NAV };
