// Radni dosije, Ekonomija i Odbrana: bilans kao jednačina i dvije naspramne strane smjernice.
window.P = window.P || {};
window.Dosije = window.Dosije || {};
Dosije.ekonomija = () => {
  const redovi = P.obracun(P.S.udjeli ?? undefined);
  const stari = P.obracun();
  const z = P.zbir(redovi);
  const clan = (ime, iznos, znak = '') => `<div><dt>${ime}</dt><dd>${znak}${P.eur(iznos)}</dd></div>`;
  const sirina = Math.max(...redovi.map((r) => Math.max(r.stanje + r.priliv, r.dug)));
  const red = (r, i) => {
    const mijenja = P.S.udjeli && r.udio !== stari[i].udio;
    return `<tr class="${r.k === P.S.kasa ? 'izabran' : ''} ${r.poslije < 0 ? 'manjak' : ''}" data-a="kasa:${r.k}"><th scope="row">${P.dugme(`kasa:${r.k}`, r.ime, 'red', r.k === P.S.kasa ? 'aria-current="true"' : '')}</th>
      <td class="broj">${mijenja ? `<s>${stari[i].udio}%</s> <b class="novo">${r.udio}%</b>` : `${r.udio}%`}</td>
      <td class="stupci"><span class="imaju" style="width:${((r.stanje + r.priliv) / sirina) * 100}%"></span><span class="duguju" style="width:${(r.dug / sirina) * 100}%"></span></td>
      <td class="broj">${P.eur(r.stanje + r.priliv)}</td><td class="broj">${P.eur(r.dug)}</td><td class="broj poslije">${r.poslije < 0 ? P.ikona('pazi') : ''}<b>${P.eur(r.poslije)}</b></td></tr>`;
  };
  return `<section class="ekonomija"><header><h1>Ekonomija</h1><p class="uvod">Procjena obračuna na kraju poteza ${P.partija.potez}, u EUR</p></header>
    <dl class="bilans">${clan('U kasama', z.stanje)}${clan('Stiže', z.priliv, '+ ')}${clan('Plaća se', z.dug, '− ')}${clan('Poslije obračuna', z.poslije, '= ')}</dl>
    <div class="radna"><div class="klizi" data-k="kase"><table class="kase"><thead><tr><th>Kasa</th><th class="broj">Udio</th><th><span class="kljuc imaju"></span>Novac <span class="kljuc duguju"></span>Obaveze</th><th class="broj">Novac</th><th class="broj">Obaveze</th><th class="broj">Poslije</th></tr></thead><tbody>${redovi.map(red).join('')}</tbody></table>${Atlas.razrada(z)}</div>
    <aside class="klizi" data-k="uzrok">${Atlas.uzrok(redovi)}</aside></div></section>`;
};
Dosije.odbrana = () => {
  const { odbrana: o, S } = P;
  const kasa = P.obracun().find((r) => r.k === 'vojska');
  const s = o.smjernice.find((x) => x.k === S.smjernica);
  const izmjene = P.izmjene(s);
  const u = P.ucinakSmjernice(s);
  const tab = (k, ime) => P.dugme(`tab:${k}`, ime, 'filter', `aria-pressed="${S.tab === k}"`);
  const strana = (naslov, nacrt) => `<section class="strana ${nacrt ? 'nacrt' : ''}"><h3>${naslov}</h3><dl class="cinjenice">${P.pravila(s).map((p) => `<div class="${nacrt && izmjene.includes(p) ? 'izmijenjen' : ''}"><dt>${p.ime}</dt><dd>${nacrt ? P.polje(s, p) : P.vrijednost(P.vazi(s, p), p.mj)}</dd></div>`).join('')}
    ${u ? `<div class="ucinak"><dt>Ostaje neraspoređeno</dt><dd>${P.broj((nacrt ? u.nacrt : u.sada).ostaje)} EUR</dd></div><div class="ucinak"><dt>Vojskama ide po potezu</dt><dd>${P.broj((nacrt ? u.nacrt : u.sada).vojskama)} EUR</dd></div>` : ''}</dl></section>`;
  const radnje = izmjene.length ? `${P.dugme(`sacuvajNacrt:${s.k}`, 'Sačuvaj nacrt', 'glavno')}${P.dugme(`odbaciNacrt:${s.k}`, 'Vrati na važeće', 'sporedno')}`
    : P.S.poruka === 'nacrt' ? `<p class="uspjeh" role="status">${P.ikona('kvaka')}Smjernica je sačuvana.</p>${P.dugme('tab:istorija', 'Vidi u istoriji', 'sporedno')}${P.dugme('nazad', 'Nazad u Središte', 'sporedno')}` : '<p class="tiho">Nema nesačuvanih izmjena.</p>';
  return `<section class="odbrana"><header><h1>Ministarstvo odbrane</h1><p class="uvod">Vodi ${P.cist(P.ministar())}, do penzije ${o.penzija} poteza. Kasa Vojska poslije obračuna: <b class="${kasa.poslije < 0 ? 'los' : ''}">${P.eur(kasa.poslije)} EUR</b> ${P.dugme('kasaVojska', 'Otvori obračun', 'veza')}</p></header>
    <div class="filteri" role="group" aria-label="Prikaz resora">${tab('smjernice', 'Smjernice')}${tab('izvjestaj', 'Izvještaj')}${tab('istorija', 'Istorija')}</div>
    ${S.tab === 'smjernice' ? `<div class="radna"><ul class="smjernice">${o.smjernice.map((x) => `<li class="${x.k === S.smjernica ? 'izabran' : ''}">${P.dugme(`smjernica:${x.k}`, `<strong>${x.ime}</strong>${P.stanjeSmjernice(x)}`, 'red', x.k === S.smjernica ? 'aria-current="true"' : '')}</li>`).join('')}</ul>
      <div class="klizi" data-k="uredjivac"><h2>${s.ime}</h2><p class="uvod">${s.opis}</p><div class="strane">${strana('Važi sada', false)}${strana('Nacrt', true)}</div><div class="radnje">${radnje}</div></div></div>` : P.tabOdbrane()}</section>`;
};
