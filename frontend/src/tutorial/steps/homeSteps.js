import { TOUR } from '../tutorialTargets.js';

const HOME = Object.freeze({ routeSuffix: '' });

const SHARED_INTRO = Object.freeze([
  {
    id: 'welcome',
    title: 'Dobrodosao u komandu',
    body: 'Ovaj kratki obilazak pokazuje gdje je sta u partiji. Nista se ne izvrsava umjesto tebe — samo orijentacija. Dalje / Nazad / Preskoci u svakom trenutku.',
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
    body: 'Početna partije: pregled stanja, otvorenih odluka i vijesti posljednjeg poteza.',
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
  },
  {
    id: 'hq-tiles',
    title: 'Brzi pokazatelji',
    body: 'Plocice sazimaju budzet, teritoriju, snagu i ratove — za igraca prvo tvoje drzave, za GM cijeli svijet.',
    target: TOUR.hqTiles,
    ...HOME,
    placement: 'bottom',
    profiles: 'any'
  }
]);

const PLAY_HQ = Object.freeze([
  {
    id: 'hq-my-state',
    title: 'Moja drzava na Sredistu',
    body: 'Panel otvorenih odluka, ponuda i ratova tvojih drzava. Klik na ime drzave vodi na punu stranicu komande.',
    target: TOUR.hqMyState,
    ...HOME,
    placement: 'right',
    profiles: 'play'
  },
  {
    id: 'hq-feed',
    title: 'Depese posljednjeg poteza',
    body: 'Naslovi vijesti poslije obracuna. Cijelo izdanje je u Hronici; hitne odluke stizu i kao Depese u HUD-u.',
    target: TOUR.hqFeed,
    ...HOME,
    placement: 'left',
    profiles: 'play'
  }
]);

const FULL_HQ = Object.freeze([
  {
    id: 'hq-feed-gm',
    title: 'Depese i pregled',
    body: 'Na Sredistu GM vidi depese posljednjeg poteza i globalne top liste. Objasnjenje moda (ako postoji) zatvara se jednom.',
    target: TOUR.hqFeed,
    ...HOME,
    placement: 'left',
    profiles: 'full'
  }
]);

export { HOME, SHARED_INTRO, PLAY_HQ, FULL_HQ };
