// Radni dosije, Odnosi: uzak registar i pregovarački zapisnik sa stranama, uslovima i ishodima.
window.P = window.P || {};
window.Dosije = window.Dosije || {};
Dosije.registar = () => {
  if (P.S.filter === 'arhiva') return P.arhiva();
  const redovi = P.registar();
  if (!redovi.length) return `<div class="prazno"><h2>${P.S.filter === 'ceka' && !P.S.upit ? 'Nijedna ponuda ne čeka tvoj odgovor' : 'Nijedna država ne odgovara pretrazi'}</h2>${P.dugme('filter:sve', 'Prikaži sve države', 'sporedno')}</div>`;
  return `<ul class="registar">${redovi.map((d) => `<li class="${d.id === P.S.drzava ? 'izabran' : ''}">${P.dugme(`drzava:${d.id}`, `<span class="ime">${P.uzorak(d.boja)}<strong>${P.cist(P.ime(d.id))}</strong></span><b>${P.znak(d.odnos)}</b><small>${Atlas.kratko(d)}</small>`, 'red', d.id === P.S.drzava ? 'aria-current="true"' : '')}</li>`).join('')}</ul>`;
};
Dosije.zapisnik = () => {
  const d = P.drzave.find((x) => x.id === P.S.drzava);
  const ponuda = P.ponudaOd(d.id);
  const odgovorena = P.odgovorenaOd(d.id);
  const sljedeca = P.otvorenePonude()[0];
  const ugovori = P.sporazumi(d);
  const i = ponuda && P.ishodiPonude(ponuda);
  const ime = P.cist(P.ime(d.id));
  const predmet = ponuda ? `<h2>${ponuda.vrsta}</h2><p class="uvod">${ime} nudi, ${P.cist(P.ime(P.partija.drzavaId))} odgovara.</p>
      <dl class="cinjenice"><div><dt>Trajanje</dt><dd>${ponuda.trajanje} poteza</dd></div><div><dt>Rok za odgovor</dt><dd class="rok">potez ${ponuda.rok}</dd></div><div><dt>Odnos sada</dt><dd>${P.znak(d.odnos)}, ${P.nivo(d.odnos).toLowerCase()}</dd></div></dl>
      <div class="ishodi"><section><h3>Ako prihvatiš</h3>${i.da.map((t) => `<p>${t}</p>`).join('')}${P.dugme(`odgovor:${ponuda.id}:da`, 'Prihvati pakt', 'glavno')}</section><section><h3>Ako odbiješ</h3>${i.ne.map((t) => `<p>${t}</p>`).join('')}${P.dugme(`odgovor:${ponuda.id}:ne`, 'Odbij', 'sporedno')}</section></div>`
    : `<h2>${ime}</h2>${odgovorena ? `<p class="uspjeh" role="status">${P.ikona('kvaka')}${P.S.odgovori[odgovorena.id] === 'da' ? `Pakt je sklopljen i važi do poteza ${P.partija.potez + odgovorena.trajanje}.` : 'Ponuda je odbijena.'}</p><div class="radnje">${sljedeca ? P.dugme(`drzava:${sljedeca.od}`, `Sljedeća ponuda: ${P.cist(P.ime(sljedeca.od))}`, 'glavno') : ''}${P.dugme('nazad', 'Nazad u Središte', sljedeca ? 'sporedno' : 'glavno')}</div>`
      : `<p class="uvod">${P.nivo(d.odnos)} odnosi, ${P.znak(d.odnos)}. Nema otvorenih pregovora.</p>${P.dugme('proba:Sastavljanje ponude razrađuje #626.', 'Nova ponuda', 'sporedno')}`}`;
  return `<article class="zapisnik">${predmet}<div class="dva"><section><h3>Na snazi</h3>${ugovori.length ? `<ul class="spisak">${ugovori.map((s) => `<li><span>${s.vrsta}</span><b>${s.do ? `do poteza ${s.do}` : 'bez roka'}</b></li>`).join('')}</ul>` : '<p class="tiho">Nema sporazuma na snazi.</p>'}</section>
    <section><h3>Posljednji događaji</h3>${d.dogadjaji.length ? `<ul class="spisak">${d.dogadjaji.slice(0, 3).map((e) => `<li><span>${P.cist(e.tekst)}</span><b>potez ${e.potez}</b></li>`).join('')}</ul>` : '<p class="tiho">Još nema zapisa.</p>'}</section></div></article>`;
};
Dosije.odnosi = () => `<section class="odnosi"><div class="lijevo"><h1>Odnosi</h1>${P.pretraga()}<div class="filteri" role="group" aria-label="Suzi registar">${P.filterDugmad()}</div><div class="klizi" data-k="registar">${Dosije.registar()}</div></div><div class="klizi" data-k="dosije">${Dosije.zapisnik()}</div></section>`;
