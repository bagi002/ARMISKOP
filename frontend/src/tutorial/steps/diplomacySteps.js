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
    body: 'Pregled odnosa i ponuda. Detaljne akcije prema drugoj drzavi rade se i sa kartice Odnosi na stranici drzave.',
    target: TOUR.pageDiplomacy,
    routeSuffix: '/diplomacy',
    placement: 'top',
    profiles: 'any'
  },
  {
    id: 'nav-un',
    title: 'UN',
    body: 'Generalna skupstina, rezolucije, sankcije i UN misije.',
    target: TOUR.nav('un'),
    routeSuffix: '/un',
    placement: 'right',
    profiles: 'any',
    ensureRail: true
  },
  {
    id: 'page-un',
    title: 'Ekran UN',
    body: 'Predlaganje i glasanje rezolucija, finansije i arhiva. Utice na rat, trgovinu i reputaciju.',
    target: TOUR.pageUn,
    routeSuffix: '/un',
    placement: 'top',
    profiles: 'any'
  }
]);

const CLOSING = Object.freeze([
  {
    id: 'dispatch',
    title: 'Depese u HUD-u',
    body: 'Hitne odluke i pisma. Zlatni brojac pokazuje koliko ceka odgovor; otvara ladicu desno.',
    target: TOUR.dispatch,
    ...HOME,
    placement: 'bottom',
    profiles: 'any'
  },
  {
    id: 'pause',
    title: 'Meni pauze',
    body: 'Esc otvara Pauzu: nastavi, podrska, podesavanja, ucitaj partiju, glavni meni. Tutorijal mozes ponovo pokrenuti iz Pauza → Tutorijal.',
    target: TOUR.pause,
    ...HOME,
    placement: 'bottom',
    profiles: 'any'
  },
  {
    id: 'done',
    title: 'Spreman za komandu',
    body: 'To je cijeli obilazak. Vrati se na Srediste, pregledaj Moju drzavu i kada budes spreman — zavrsi potez. Sretno.',
    target: TOUR.hq,
    ...HOME,
    placement: 'bottom',
    profiles: 'any'
  }
]);

export { DIPLOMACY, CLOSING };
