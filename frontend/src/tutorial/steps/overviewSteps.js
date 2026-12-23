import { TOUR } from '../tutorialTargets.js';

const MAP = Object.freeze({ routeSuffix: '/map' });

// Mapa prati raspored iz REQ-SW-955 (REQ-SW-1090): alati gore, legenda lijevo, jedan desni detalj i zum uz desnu ivicu.
// Legenda se može sakriti, pa je njen korak `optional` i kratko se čeka.
const OVERVIEW_NAV = Object.freeze([
  {
    id: 'nav-map',
    title: 'Mapa',
    body: 'Strategijska mapa teritorija, gradova i jedinica. Ovdje se izdaju naredbe kretanja i prati tok rata.',
    target: TOUR.nav('map'),
    ...MAP,
    placement: 'right',
    profiles: 'any',
    ensureRail: true
  },
  {
    id: 'page-map',
    title: 'Ekran mape',
    body: 'Mapa zauzima cijeli ekran. Klik na državu, grad ili jedinicu otvara jedan detalj desno; Esc zatvara samo najgornji sloj, a pauzu tek kad ništa nije otvoreno.',
    target: TOUR.pageMap,
    ...MAP,
    placement: 'top',
    profiles: 'any'
  },
  {
    id: 'map-tools',
    title: 'Alati mape',
    body: '„Moja država“ i „Pronađi“ služe za snalaženje, zatim prikaz (Države, Nacionalnosti), slojevi, vojni slojevi i Legenda. Zum i nivo jedinica su uz desnu ivicu.',
    target: TOUR.mapTools,
    ...MAP,
    placement: 'bottom',
    profiles: 'any'
  },
  {
    id: 'map-legend',
    title: 'Legenda',
    body: 'Boje država, vojne oznake i razmjera mape. Uključuješ je i sklanjaš dugmetom „Legenda“, a izbor se pamti.',
    target: TOUR.mapLegend,
    fallbackTarget: TOUR.mapTools,
    ...MAP,
    placement: 'right',
    profiles: 'any',
    optional: true
  },
  {
    id: 'nav-chronicle',
    title: 'Hronika',
    body: 'Novine partije: arhiva izdanja po potezu. Poslije obračuna se otvori novo izdanje, a kad ga zatvoriš, izvještaj poteza.',
    target: TOUR.nav('chronicle'),
    routeSuffix: '/chronicle',
    placement: 'right',
    profiles: 'any',
    ensureRail: true
  },
  {
    id: 'page-chronicle',
    title: 'Arhiva hronike',
    body: 'Lijevo su izdanja, desno listaš odabrani broj: „Listaj dalje“, klik na ugao strane ili strelice.',
    target: TOUR.pageChronicle,
    routeSuffix: '/chronicle',
    placement: 'top',
    profiles: 'any'
  },
  {
    id: 'nav-statistics',
    title: 'Statistika',
    body: 'Grafovi i tabele po državama, industriji i nacionalnostima, za poređenje snage i trendova.',
    target: TOUR.nav('statistics'),
    routeSuffix: '/statistics',
    placement: 'right',
    profiles: 'any',
    ensureRail: true
  },
  {
    id: 'page-statistics',
    title: 'Ekran statistike',
    body: 'Kartice i serije kroz poteze. Filterima poređeš svoje i tuđe pokazatelje.',
    target: TOUR.pageStatistics,
    routeSuffix: '/statistics',
    placement: 'top',
    profiles: 'any'
  }
]);

export { OVERVIEW_NAV };
