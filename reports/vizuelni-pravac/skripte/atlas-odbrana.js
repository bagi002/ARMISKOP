// Terenski atlas, Ministarstvo odbrane: smjernice lijevo, jedna tabela „važi sada / nacrt“ desno.
window.P = window.P || {};
window.Atlas = window.Atlas || {};
P.stanjeSmjernice = (s) => {
  const n = P.izmjene(s).length;
  if (n) return `<span class="oznaka ceka">Nacrt, ${n} ${P.uz(n, 'izmjena', 'izmjene', 'izmjena')}</span>`;
  return P.vazi(s, P.pravila(s)[0]) ? '<span class="oznaka dobro">Uključena</span>' : '<span class="tiho">Isključena</span>';
};
P.ucinakSmjernice = (s) => {
  if (s.k !== 'budzeti') return '';
  const p = s.parametri.find((x) => x.k === 'nerasp');
  const sada = P.ostatakKase(P.vazi(s, p));
  const nacrt = P.ostatakKase(P.uNacrtu(s, p));
  return { sada, nacrt };
};
P.istorija = () => [Object.keys(P.sacuvano).length > 0 && [P.partija.potez, `Sačuvana izmjena: ${P.odbrana.smjernice.filter((s) => P.pravila(s).some((p) => P.sacuvano[`${s.k}.${p.k}`] !== undefined)).map((s) => s.ime).join(', ')}`], [P.partija.potez, 'Uključene smjernice: Raspodjela budžeta vojski, Generali i ciljevi'], [P.partija.potez, `Imenovan nosilac resora: ${P.ministar()}`]].filter(Boolean);
P.tabOdbrane = () => (P.S.tab === 'izvjestaj'
  ? `<div class="prazno"><h2>Prvi izvještaj stiže poslije obračuna</h2><p>Smjernice su uključene u potezu ${P.partija.potez}. Ovdje će pisati šta je resor uradio, za koju smjernicu i koliko je potrošio.</p></div>`
  : `<ul class="spisak istorija">${P.istorija().map(([t, x]) => `<li><span>${P.cist(x)}</span><b>potez ${t}</b></li>`).join('')}</ul>`);
Atlas.uredjivac = () => {
  const s = P.odbrana.smjernice.find((x) => x.k === P.S.smjernica);
  const izmjene = P.izmjene(s);
  const u = P.ucinakSmjernice(s);
  return `<article class="uredjivac"><header><div><h2>${s.ime}</h2><p>${s.opis}</p></div>${P.stanjeSmjernice(s)}</header>
    <table class="poredi"><thead><tr><th>Pravilo</th><th>Važi sada</th><th>Nacrt</th></tr></thead><tbody>${P.pravila(s).map((p) => `<tr class="${izmjene.includes(p) ? 'izmijenjen' : ''}"><th scope="row">${p.ime}</th><td>${P.vrijednost(P.vazi(s, p), p.mj)}</td><td>${P.polje(s, p)}</td></tr>`).join('')}
    ${u ? `<tr class="ucinak"><th scope="row">Ostaje neraspoređeno po potezu</th><td>${P.broj(u.sada.ostaje)} EUR</td><td>${P.broj(u.nacrt.ostaje)} EUR</td></tr><tr class="ucinak"><th scope="row">Vojskama ide po potezu</th><td>${P.broj(u.sada.vojskama)} EUR</td><td>${P.broj(u.nacrt.vojskama)} EUR</td></tr>` : ''}</tbody></table>
    <footer>${izmjene.length ? `${P.dugme(`sacuvajNacrt:${s.k}`, 'Sačuvaj nacrt', 'glavno')}${P.dugme(`odbaciNacrt:${s.k}`, 'Vrati na važeće', 'sporedno')}<p>Nacrt počinje da važi kad ga sačuvaš.</p>`
    : P.S.poruka === 'nacrt' ? `<p class="uspjeh" role="status">${P.ikona('kvaka')}Smjernica je sačuvana.</p>${P.dugme('tab:istorija', 'Vidi u istoriji', 'sporedno')}${P.dugme('nazad', 'Nazad u Središte', 'sporedno')}` : '<p>Nema nesačuvanih izmjena.</p>'}</footer></article>`;
};
Atlas.odbrana = () => {
  const { odbrana: o, S } = P;
  const kasa = P.obracun().find((r) => r.k === 'vojska');
  const tab = (k, ime) => P.dugme(`tab:${k}`, ime, 'filter', `aria-pressed="${S.tab === k}"`);
  return `<section class="odbrana"><header class="resor"><h1>Ministarstvo odbrane</h1><dl><div><dt>Nosilac</dt><dd>${P.cist(P.ministar())}, do penzije ${o.penzija} poteza</dd></div>
      <div><dt>Kasa Vojska poslije obračuna</dt><dd class="${kasa.poslije < 0 ? 'los' : ''}">${P.eur(kasa.poslije)} EUR ${P.dugme('kasaVojska', 'Otvori obračun', 'veza')}</dd></div><div><dt>Premijer mijenja smjernice</dt><dd>${o.premijer ? 'Da' : 'Ne'}</dd></div></dl></header>
    <div class="filteri" role="group" aria-label="Prikaz resora">${tab('smjernice', 'Smjernice')}${tab('izvjestaj', 'Izvještaj')}${tab('istorija', 'Istorija')}</div>
    ${S.tab === 'smjernice' ? `<div class="radna"><ul class="smjernice">${o.smjernice.map((s) => `<li class="${s.k === S.smjernica ? 'izabran' : ''}">${P.dugme(`smjernica:${s.k}`, `${P.simbol(s.k)}<strong>${s.ime}</strong>${P.stanjeSmjernice(s)}`, 'red', s.k === S.smjernica ? 'aria-current="true"' : '')}</li>`).join('')}</ul><div class="klizi" data-k="uredjivac">${Atlas.uredjivac()}</div></div>` : P.tabOdbrane()}</section>`;
};
