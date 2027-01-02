// Vrijednost posljednjeg uloženog EUR (REQ-SW-1574, analiza poglavlje 8): država redom po vrijednosti po EUR
// prihvata korake ponuda dok ne potroši cijeli godišnji prihod; vrijednost je omjer koraka na kojem ga potroši.

// koraci = [{ cost, value }], godisnji = godišnji prihod u EUR.
function posljednjiEur(koraci, godisnji) {
  const poRedu = koraci.filter((korak) => korak.cost > 0).sort((a, b) => b.value / b.cost - a.value / a.cost);
  const isplativo = poRedu.filter((korak) => korak.value >= korak.cost).reduce((zbir, korak) => zbir + korak.cost, 0);
  const udio = godisnji > 0 ? Math.min(1, isplativo / godisnji) : 0;
  let potroseno = 0;
  for (const korak of poRedu) {
    potroseno += korak.cost;
    if (godisnji > 0 && potroseno >= godisnji) return { vrijednost: korak.value / korak.cost, isplativUdio: udio };
  }
  return { vrijednost: 0, isplativUdio: udio };
}

export { posljednjiEur };
