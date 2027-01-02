// Vrijednost posljednjeg uloženog EUR (REQ-SW-1665), ista definicija kao u mjeraču ekonomije
// (tools/mjerac-ekonomije/posljednjiEur.mjs, REQ-SW-1574): država redom po vrijednosti po EUR prihvata korake ponuda
// industrije i obrazovanja dok ne potroši cijeli godišnji prihod; vrijednost je omjer koraka na kojem ga potroši, a 0
// kad koraci ponestanu prije. Mjeri se privreda, pa nema težina profila ni povjerenja.
const stepsOf = (offers) => offers.flatMap((offer) => offer.steps).filter((step) => step.cost > 0)
  .sort((left, right) => right.value / right.cost - left.value / left.cost);

function lastEuroValue(offers, money) {
  if (!(money > 0)) return 0;
  let spent = 0;
  for (const step of stepsOf(offers)) {
    spent += step.cost;
    if (spent >= money) return step.value / step.cost;
  }
  return 0;
}

// Koliko EUR se po ponudama može uložiti tako da se vrati bar koliko je uloženo.
function goodAmount(offers) {
  return stepsOf(offers).filter((step) => step.value >= step.cost).reduce((sum, step) => sum + step.cost, 0);
}

export { goodAmount, lastEuroValue };
