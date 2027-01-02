// Ponude ministara za mjerenje (REQ-SW-1574): isti ulaz koji ministri čitaju u potezu i iste funkcije iz
// shared/government/offers. Samo čita; igra se ne mijenja i ništa se ne hvata usput.
import { posljednjiEur } from './posljednjiEur.mjs';
import { PONUDE } from './registar.mjs';

const POTEZA_GODISNJE = 4;

// Gradovi države (konfederacije sa članicama) sa fabrikama i univerzitetima.
async function ucitajGradove(ministri, context, stateId) {
  const industrija = await ministri.buildMinistryInput('industry', context, stateId);
  const prosvjeta = await ministri.buildMinistryInput('education', context, stateId);
  const skolstvo = new Map(prosvjeta.cities.map((city) => [city.id, city]));
  return industrija.cities.map((city) => ({
    ...city, universities: skolstvo.get(city.id)?.universities ?? [],
    // Naučni centri (#1180); starije stanje koda ih nema.
    centers: skolstvo.get(city.id)?.centers ?? [], science: skolstvo.get(city.id)?.science ?? null
  }));
}

// prihodi = Map(stateId -> godišnji prihod). Vraća Map(stateId -> { vrijednost, isplativUdio }).
// Popust je mirnodopski, da ratna opasnost ne mijenja mjerilo ekonomije.
async function izmjeriPonude(igra, simulationId, prihodi) {
  const context = await igra.ministri.loadMinistryContext(simulationId, 'education');
  const mjere = new Map();
  for (const [stateId, godisnji] of prihodi) {
    const cities = await ucitajGradove(igra.ministri, context, stateId);
    const labor = igra.vlada.summarizeLaborMarket(cities);
    const ulaz = {
      cities, worldCities: context.presentedCities, discount: igra.ponude.resolveDiscount(0), cycleTurns: POTEZA_GODISNJE,
      budget: godisnji, laborTight: igra.vlada.isLaborTight(labor, igra.vlada.DEFAULT_LABOR_TIGHT_PERCENT)
    };
    // Ponuda koje u starijem stanju koda nema se preskače.
    const koraci = PONUDE.flatMap((ponuda) => igra.ponude[ponuda.funkcija]?.(ulaz).steps ?? []);
    mjere.set(stateId, posljednjiEur(koraci, godisnji));
  }
  return mjere;
}

export { izmjeriPonude };
