// Terenski atlas, Odnosi: cijeli registar lijevo, dosije izabrane države desno.
window.P = window.P || {};
window.Atlas = window.Atlas || {};
Atlas.kratko = (d) => {
  if (P.ponudaOd(d.id)) return `<span class="oznaka ceka">Čeka tebe</span>`;
  const vrste = [...new Set(P.sporazumi(d).map((s) => ({ Savez: 'Savez', 'Trgovinski sporazum': 'Trgovina', 'Pakt o nenapadanju': 'Pakt' })[s.vrsta]))];
  return vrste.length ? vrste.sort((a, b) => (b === 'Savez') - (a === 'Savez')).join(', ') : '<span class="tiho">Bez sporazuma</span>';
};
Atlas.registar = () => {
  const redovi = P.registar();
  if (P.S.filter === 'arhiva') return P.arhiva();
  if (!redovi.length) return `<div class="prazno"><h2>${P.S.filter === 'ceka' && !P.S.upit ? 'Nijedna ponuda ne čeka tvoj odgovor' : 'Nijedna država ne odgovara pretrazi'}</h2>${P.dugme('filter:sve', 'Prikaži sve države', 'sporedno')}</div>`;
  return `<table class="registar"><thead><tr><th>Država</th><th>Stanje</th><th colspan="2">Odnos</th><th class="broj">Po potezu</th></tr></thead><tbody>
    ${redovi.map((d) => `<tr class="${d.id === P.S.drzava ? 'izabran' : ''}" data-a="drzava:${d.id}"><th scope="row">${P.dugme(`drzava:${d.id}`, `${P.uzorak(d.boja)}<span>${P.cist(P.ime(d.id))}</span>`, 'red', d.id === P.S.drzava ? 'aria-current="true"' : '')}</th>
      <td>${Atlas.kratko(d)}</td><td class="traka-celija">${P.trakaOdnosa(d.odnos)}</td><td class="broj">${P.znak(d.odnos)}</td><td class="broj tiho">${d.promjena ? P.znak(d.promjena) : '0'}</td></tr>`).join('')}</tbody></table>`;
};
Atlas.dosije = () => {
  const d = P.drzave.find((x) => x.id === P.S.drzava);
  const ponuda = P.ponudaOd(d.id);
  const odgovorena = P.odgovorenaOd(d.id);
  const sljedeca = P.otvorenePonude()[0];
  const ishod = ponuda && P.ishodiPonude(ponuda);
  const glavno = ponuda ? `<section class="ponuda"><div class="ponuda-glava">${P.simbolSporazuma(ponuda.vrsta)}<h3>${ponuda.vrsta} na ${ponuda.trajanje} poteza</h3><p class="rok">Odgovori do poteza ${ponuda.rok}</p></div>
      <div class="ishodi"><div><h4>Ako prihvatiš</h4><ul>${ishod.da.map((t) => `<li>${t}</li>`).join('')}</ul></div><div><h4>Ako odbiješ</h4><ul>${ishod.ne.map((t) => `<li>${t}</li>`).join('')}</ul></div></div>
      <div class="radnje">${P.dugme(`odgovor:${ponuda.id}:da`, 'Prihvati pakt', 'glavno')}${P.dugme(`odgovor:${ponuda.id}:ne`, 'Odbij', 'sporedno')}</div></section>`
    : odgovorena ? `<section class="ponuda zavrseno" role="status"><h3>${P.ikona('kvaka')}${P.S.odgovori[odgovorena.id] === 'da' ? `Pakt je sklopljen i važi do poteza ${P.partija.potez + odgovorena.trajanje}` : 'Ponuda je odbijena'}</h3>
      <div class="radnje">${sljedeca ? P.dugme(`drzava:${sljedeca.od}`, `Sljedeća ponuda: ${P.cist(P.ime(sljedeca.od))}`, 'glavno') : ''}${P.dugme('nazad', 'Nazad u Središte', sljedeca ? 'sporedno' : 'glavno')}</div></section>`
      : `<section class="ponuda mirna"><p>Nema otvorenih pregovora.</p>${P.dugme('proba:Sastavljanje ponude razrađuje #626.', 'Nova ponuda', 'sporedno')}</section>`;
  const ugovori = P.sporazumi(d);
  return `<article class="dosije"><header style="--drzava:${d.boja}"><div><h2>${P.cist(P.ime(d.id))}</h2><p>${P.nivo(d.odnos)} odnosi, ${P.znak(d.odnos)}. Reputacija ${d.reputacija}.</p></div><output class="ocjena" aria-label="Odnos">${P.znak(d.odnos)}</output></header>${glavno}
    <div class="dva"><section><h3>Na snazi</h3>${ugovori.length ? `<ul class="spisak">${ugovori.map((s) => `<li>${P.simbolSporazuma(s.vrsta)}<span>${s.vrsta}</span><b>${s.do ? `do poteza ${s.do}` : 'bez roka'}</b></li>`).join('')}</ul>` : '<p class="tiho">Nema sporazuma na snazi.</p>'}</section>
    <section><h3>Posljednji događaji</h3>${d.dogadjaji.length ? `<ul class="spisak">${d.dogadjaji.slice(0, 3).map((e) => `<li><span>${P.cist(e.tekst)}</span><b>potez ${e.potez}</b></li>`).join('')}</ul>` : '<p class="tiho">Još nema zapisa.</p>'}</section></div></article>`;
};
Atlas.odnosi = () => `<section class="odnosi"><div class="lijevo"><div class="alatke"><h1>Odnosi</h1>${P.pretraga()}</div><div class="filteri" role="group" aria-label="Suzi registar">${P.filterDugmad()}</div><div class="klizi" data-k="registar">${Atlas.registar()}</div></div><div class="klizi" data-k="dosije">${Atlas.dosije()}</div></section>`;
