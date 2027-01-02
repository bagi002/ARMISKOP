import { amountWorth, bestReturn } from './offerCurve.js';

// Vrijednost posljednjeg uloženog EUR (REQ-SW-1665), ista definicija kao u mjeraču ekonomije (#1178): država uloži
// cijeli godišnji prihod u najbolje što joj nude ministri koji ulažu u razvoj (industrija i obrazovanje), a vrijednost
// je koliko po EUR vrati posljednji dio tog novca. Ponude su one po kojima premijer dijeli budžet, bez težina profila i
// povjerenja, jer se mjeri privreda, a ne sklonost vlade.
const STEPS = 200;
// Ulaganje je dobro kad po uloženom EUR vraća bar koliko je uloženo.
const GOOD_RETURN = 1;

function lastEuroValue(offers, money) {
  if (!(money > 0) || !offers.length) return 0;
  const amounts = offers.map(() => 0);
  const step = money / STEPS;
  let last = 0;
  for (let index = 0; index < STEPS; index += 1) {
    const returns = offers.map((offer, at) => bestReturn(offer, amounts[at]));
    const best = returns.reduce((pick, value, at) => (value > returns[pick] ? at : pick), 0);
    if (!(returns[best] > 0)) return 0;
    amounts[best] += step;
    last = returns[best];
  }
  return last;
}

// Koliko EUR se po ponudama može uložiti tako da se vrati.
function goodAmount(offers) {
  return offers.reduce((sum, offer) => sum + amountWorth(offer, GOOD_RETURN), 0);
}

export { GOOD_RETURN, goodAmount, lastEuroValue };
