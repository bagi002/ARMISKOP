import { TOUR } from '../tutorialTargets.js';
import { HOME } from './homeSteps.js';

const DIPLOMACY = Object.freeze([
  {
    id: 'nav-diplomacy',
    title: 'Odnosi i sporazumi',
    body: 'Diplomatija: odnosi -100 do +100, sporazumi, konfederacije, ambasade i sunarodnici.',
    target: TOUR.nav('diplomacy'),
    routeSuffix: '/diplomacy',
    placement: 'right',
    profiles: 'any',
    ensureRail: true
  },
  {
    id: 'page-diplomacy',
    title: 'Ministarstvo spoljnih poslova',
    body: 'Pregled odnosa i ponuda. Radnje prema drugoj državi rade se i sa sekcije Odnosi na stranici države.',
    target: TOUR.pageDiplomacy,
    routeSuffix: '/diplomacy',
    placement: 'top',
    profiles: 'any'
  },
  {
    id: 'nav-un',
    title: 'UN',
    body: 'Generalna skupština, rezolucije, sankcije i UN misije.',
    target: TOUR.nav('un'),
    routeSuffix: '/un',
    placement: 'right',
    profiles: 'any',
    ensureRail: true
  },
  {
    id: 'page-un',
    title: 'Ekran UN',
    body: 'Predlaganje i glasanje rezolucija, finansije i arhiva. Utiče na rat, trgovinu i ugled.',
    target: TOUR.pageUn,
    routeSuffix: '/un',
    placement: 'top',
    profiles: 'any'
  }
]);

const CLOSING = Object.freeze([
  {
    id: 'dispatch',
    title: 'Depeše u HUD-u',
    body: 'Hitne odluke i pisma. Broj pokazuje koliko čeka odgovor; klik otvara fioku desno, a Esc je zatvara.',
    target: TOUR.dispatch,
    ...HOME,
    placement: 'bottom',
    profiles: 'any'
  },
  {
    id: 'pause',
    title: 'Meni pauze',
    body: 'Esc ili dugme Pauza otvara meni: Nastavi, Tutorijal, Podrška (prijava problema), Podešavanja (tema, kretanje i prečice), Učitaj partiju i Glavni meni. Poslije zatvaranja fokus se vraća tamo gdje je bio.',
    target: TOUR.pause,
    ...HOME,
    placement: 'bottom',
    profiles: 'any'
  },
  {
    id: 'done',
    title: 'Spreman za komandu',
    body: 'To je cijeli obilazak. Pregledaj „Za ovaj potez“ i Moju državu, pa kada budeš spreman, završi potez. Tutorijal ponovo otvaraš iz Pauza → Tutorijal.',
    target: TOUR.hq,
    ...HOME,
    placement: 'bottom',
    profiles: 'any'
  }
]);

export { DIPLOMACY, CLOSING };
