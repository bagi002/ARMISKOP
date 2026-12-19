// Dijelovi koje koriste oba pravca: ikone, polja i potvrde. Raspored ekrana je u atlas-*.js i dosije-*.js.
window.P = window.P || {};
P.cist = (t) => String(t).replace(/[&<>"]/g, (z) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[z]);
const CRTEZI = {
  nazad: 'M15 5l-7 7 7 7', dalje: 'M9 5l7 7-7 7', dolje: 'M6 9l6 6 6-6', posta: 'M3 6h18v12H3zM3 7l9 7 9-7', pauza: 'M8 5v14M16 5v14',
  trazi: 'M10.5 17a6.5 6.5 0 100-13 6.5 6.5 0 000 13zM15.5 15.5L21 21', pazi: 'M12 4l9 16H3zM12 10v5M12 17.4v.2', kvaka: 'M5 12.5l4.5 4.5L19 7', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14'
};
P.ikona = (k) => `<svg class="ikona" viewBox="0 0 24 24" aria-hidden="true"><path d="${CRTEZI[k]}"/></svg>`;
// Dugme sa radnjom; data-f čuva fokus kada se ekran ponovo iscrta.
P.dugme = (radnja, sadrzaj, klasa = '', atributi = '') => `<button type="button" class="${klasa}" data-a="${radnja}" data-f="${radnja}" ${atributi}>${sadrzaj}</button>`;
P.uzorak = (boja) => `<span class="uzorak" style="background:${boja}"></span>`;

// Odnos -100..100: traka ide od sredine, broj uvijek stoji uz nju.
P.trakaOdnosa = (v) => `<span class="odnos-traka" aria-hidden="true"><i class="${v < 0 ? 'hladno' : 'toplo'}" style="${v < 0 ? 'right' : 'left'}:50%;width:${Math.abs(v) / 2}%"></i></span>`;
P.polje = (s, p) => {
  const v = P.uNacrtu(s, p);
  const kljuc = `${s.k}.${p.k}`;
  if (typeof v === 'boolean') return `<button type="button" class="prekidac" role="switch" aria-checked="${v}" aria-label="${p.ime}" data-a="param:${kljuc}:${v ? 0 : 1}" data-f="param:${kljuc}"><i></i>${v ? 'Da' : 'Ne'}</button>`;
  const korak = (smjer, ikona, rijec) => P.dugme(`korak:${kljuc}:${smjer}`, P.ikona(ikona), 'kvadrat', `aria-label="${rijec}: ${p.ime}" ${(smjer < 0 ? v <= p.min : v >= p.max) ? 'disabled' : ''}`);
  return `<span class="koraci">${korak(-1, 'minus', 'Smanji')}<output>${P.vrijednost(v, p.mj)}</output>${korak(1, 'plus', 'Povećaj')}</span>`;
};
P.pretraga = () => `<label class="trazi">${P.ikona('trazi')}<span class="skriveno">Pronađi državu</span><input id="trazi" data-f="trazi" type="search" placeholder="Pronađi državu" value="${P.cist(P.S.upit)}" autocomplete="off"></label>`;
P.filterDugmad = () => P.filteri.map(([k, ime, f]) => P.dugme(`filter:${k}`, `${ime} <b>${P.drzave.filter(f).length}</b>`, 'filter', `aria-pressed="${P.S.filter === k}"`)).join('')
  + P.dugme('filter:arhiva', 'Arhiva', 'filter', `aria-pressed="${P.S.filter === 'arhiva'}"`);

// Tok odgovora na ponudu: isti sadržaj u oba pravca, omotač i raspored određuje ekran.
P.ishodiPonude = (p) => {
  const d = P.drzave.find((x) => x.id === p.od);
  return {
    da: [`Pakt važi od poteza ${P.partija.potez} do poteza ${P.partija.potez + p.trajanje}.`, `Odnos se mijenja za ${P.znak(Math.round((d.promjena + 1) * 100) / 100)} po potezu umjesto ${P.znak(d.promjena)}.`, 'Ako objaviš rat dok pakt važi, odnos sa svim državama pada za 5.'],
    ne: ['Ponuda se zatvara bez kazne.', `Odnos se i dalje mijenja za ${P.znak(d.promjena)} po potezu.`, 'Ostali sporazumi sa ovom državom ostaju na snazi.']
  };
};
P.igracNaPotezu = () => {
  if (P.S.igra === 'sp') return { tekst: 'Završi potez', opis: '' };
  const spremnih = P.partija.igraci.filter((i) => i.spreman).length + (P.S.spreman ? 1 : 0);
  return { tekst: P.S.spreman ? 'Povuci spremnost' : 'Spreman za potez', opis: `Spremno ${spremnih} od ${P.partija.igraci.length}` };
};
P.arhiva = () => {
  const r = P.raspustanje;
  return `<div class="arhiva"><details><summary><strong>${r.naziv}</strong><span>${r.ishod}</span></summary><dl><div><dt>Predlagač</dt><dd>${r.predlagac}</dd></div><div><dt>Glasanje</dt><dd>${r.glasovi}</dd></div><div><dt>Trezor</dt><dd>${r.trezor}</dd></div></dl></details>
  <ul>${P.istekli.map((s) => `<li><strong>${s.vrsta}</strong><span>${P.cist(s.sa)}</span><span>potezi ${s.od} do ${s.do}</span></li>`).join('')}</ul></div>`;
};
P.ostalo = () => `<section class="ostalo"><h1>${P.S.ostalo.ime}</h1><p>Ovo odredište nije dio probe. Preuređuje ga tiket #${P.S.ostalo.tiket}.</p>${P.dugme('idi:srediste', 'Vrati se u Središte', 'glavno')}</section>`;
