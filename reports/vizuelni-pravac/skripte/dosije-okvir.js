// Radni dosije: sva odredišta stalno ispisana lijevo kao sadržaj spisa, uska traka partije iznad radnog lista.
window.P = window.P || {};
window.Dosije = window.Dosije || {};
Dosije.okvir = (sadrzaj) => {
  const { partija: g, S } = P;
  const potez = P.igracNaPotezu();
  const ulaz = P.trenutniUlaz();
  return `<aside class="sadrzaj"><div class="partija"><strong>${g.ime}</strong><span>${S.igra === 'sp' ? 'Samostalna igra' : 'Mrežna igra'}</span></div>
      <nav aria-label="Glavni meni">${P.meni.map((m) => `<section class="${ulaz === m.k ? 'aktivan' : ''}">${m.stavke ? `<h2>${m.ime}</h2>${m.stavke.map((s) => P.stavkaMenija(s)).join('')}` : P.stavkaMenija(m, 'ulaz')}</section>`).join('')}</nav></aside>
    <div class="list"><header class="traka"><span class="vlasnik">${P.uzorak(g.boja)}<strong>${P.cist(P.ime(g.drzavaId))}</strong></span><span>Potez ${g.potez}, ${g.datum}</span><span>U kasama ${P.eur(P.zbir(P.obracun()).stanje)} EUR</span>${potez.opis ? `<span>${potez.opis}</span>` : ''}
      <div class="komande">${S.iz === 'srediste' && S.ekran !== 'srediste' ? P.dugme('nazad', `${P.ikona('nazad')}Nazad u Središte`, 'tiho') : ''}${P.dugme('proba:Depeše ostaju kao danas.', `Depeše ${g.depese}`, 'sporedno')}${P.dugme('proba:Pauza ostaje kao danas.', 'Pauza', 'sporedno')}${P.dugme('potez', potez.tekst, 'glavno')}</div></header>
    <main>${sadrzaj}</main></div>`;
};
Dosije.srediste = () => {
  const { partija: g } = P;
  const odluke = P.odluke();
  const z = P.zbir(P.obracun());
  const tabela = `<table class="predmeti"><thead><tr><th>Rok</th><th>Predmet</th><th><span class="skriveno">Radnja</span></th></tr></thead><tbody>${odluke.map((o, i) => `<tr><td class="${o.rok === g.potez ? 'los' : ''}">${i && odluke[i - 1].rok === o.rok ? `<span class="skriveno">Potez ${o.rok}</span>` : o.rok === g.potez ? 'Ovaj potez' : `Potez ${o.rok}`}</td>
      <td><strong>${P.cist(o.naslov)}</strong><p>${o.posljedica}</p></td><td>${P.dugme(`otvori:${o.k}`, o.radnja, i ? 'sporedno' : 'glavno')}</td></tr>`).join('')}</tbody></table>`;
  const prazno = `<div class="prazno"><h2>Nijedan predmet ne čeka</h2><p>Sve kase pokrivaju obaveze i nijedna ponuda nije otvorena. Prvi sporazum ističe u potezu ${P.sljedeciRok()}.</p>${P.dugme('idi:odnosi', 'Pregledaj sporazume', 'sporedno')}</div>`;
  return `<section class="srediste"><div class="klizi" data-k="predmeti"><h1>${odluke.length ? `${odluke.length} ${P.uz(odluke.length, 'predmet čeka', 'predmeta čekaju', 'predmeta čeka')} odluku` : 'Izvještaj za potez'}</h1>${odluke.length ? tabela : prazno}</div>
    <aside><h2>Stanje države</h2><dl class="cinjenice"><div><dt>Stiže</dt><dd>${P.broj(z.priliv)} EUR</dd></div><div><dt>Plaća se</dt><dd>${P.broj(z.dug)} EUR</dd></div><div><dt>Sporazumi na snazi</dt><dd>${P.drzave.reduce((n, d) => n + P.sporazumi(d).length, 0)}</dd></div></dl>
      <h2>Od prošlog poteza</h2><ul class="vijesti">${g.vijesti.map((v) => `<li>${v}</li>`).join('')}</ul></aside></section>`;
};
