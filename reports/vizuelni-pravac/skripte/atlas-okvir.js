// Terenski atlas: tanka gornja traka sa pet ulaza, meni odredišta ispod ulaza, sadržaj preko cijele širine.
window.P = window.P || {};
window.Atlas = window.Atlas || {};
Atlas.ulaz = (m) => {
  const aktivan = P.trenutniUlaz() === m.k;
  const oznaka = aktivan ? 'aria-current="true"' : '';
  if (!m.stavke) return P.dugme(m.ekran ? `idi:${m.ekran}` : `ostalo:${m.ime}:${m.tiket}`, m.ime, 'ulaz', oznaka);
  const otvoren = P.S.meni === m.k;
  return `<div class="ulaz-grupa">${P.dugme(`meni:${m.k}`, `${m.ime}${P.ikona('dolje')}`, 'ulaz', `${oznaka} aria-expanded="${otvoren}" aria-controls="meni-${m.k}"`)}
    <div class="odredista" id="meni-${m.k}" ${otvoren ? '' : 'hidden'}>${m.stavke.map((s) => P.stavkaMenija(s)).join('')}</div></div>`;
};
Atlas.okvir = (sadrzaj) => {
  const { partija: g, S } = P;
  const potez = P.igracNaPotezu();
  const kase = P.zbir(P.obracun());
  const grupa = P.meni.find((m) => m.k === P.trenutniUlaz());
  const podtraka = grupa?.stavke && S.ekran !== 'ostalo' ? `<div class="podtraka">
      <span class="vlasnik">${P.uzorak(g.boja)}${P.cist(P.ime(g.drzavaId))}</span>
      <nav aria-label="${grupa.ime}">${grupa.stavke.map((s) => P.stavkaMenija(s, 'podulaz')).join('')}</nav>
      ${S.iz === 'srediste' ? P.dugme('nazad', `${P.ikona('nazad')}Nazad u Središte`, 'tiho') : ''}</div>` : '';
  return `<header class="traka">
    <div class="partija"><strong>${g.ime}</strong><span>${S.igra === 'sp' ? 'Samostalna igra' : 'Mrežna igra'}</span></div>
    <nav class="ulazi" aria-label="Glavni meni">${P.meni.map(Atlas.ulaz).join('')}</nav>
    <dl class="stanje"><div><dt>Potez ${g.potez}</dt><dd>${g.datum}</dd></div><div><dt>U kasama</dt><dd>${P.eur(kase.stanje)} EUR <span class="promjena" title="Promjena poslije obračuna">${kase.poslije < kase.stanje ? '' : '+'}${P.eur(kase.poslije - kase.stanje)}</span></dd></div>${potez.opis ? `<div><dt>Igrači</dt><dd>${potez.opis}</dd></div>` : ''}</dl>
    <div class="komande">${P.dugme('proba:Depeše ostaju kao danas.', `${P.ikona('posta')}<span>Depeše</span><b>${g.depese}</b>`, 'kvadrat depese')}
    ${P.dugme('proba:Pauza ostaje kao danas.', `${P.ikona('pauza')}<span>Pauza</span>`, 'kvadrat depese')}
    ${P.dugme('potez', potez.tekst, 'glavno')}</div></header>${podtraka}<main>${sadrzaj}</main>`;
};

// Lijevo stoji postojeća mapa igre bez izmjena (ovdje snimak); u igri je to ista komponenta za svaki scenario.
Atlas.srediste = () => {
  const { S, partija: g } = P;
  const odluke = P.odluke();
  const rokovi = [...new Set(odluke.map((o) => o.rok))];
  // Prvi rok nosi glavnu radnju; ostali predmeti se otvaraju klikom na cijeli red.
  const red = (o) => (o === odluke[0]
    ? `<li class="prva">${P.simbolOdluke(o)}<div><strong>${P.cist(o.naslov)}</strong><p>${o.posljedica}</p>${P.dugme(`otvori:${o.k}`, o.radnja, 'glavno')}</div></li>`
    : `<li>${P.dugme(`otvori:${o.k}`, `${P.simbolOdluke(o)}<span><strong>${P.cist(o.naslov)}</strong><small>${o.kratko}</small></span>${P.ikona('dalje')}`, 'predmet')}</li>`);
  const prazno = `<div class="prazno"><h2>Nijedna odluka ne čeka</h2><p>Sve kase pokrivaju obaveze i nijedna ponuda nije otvorena. Prvi sporazum ističe u potezu ${P.sljedeciRok()}.</p>${P.dugme('idi:odnosi', 'Pregledaj sporazume', 'sporedno')}</div>`;
  return `<section class="srediste"><h1 class="skriveno">Središte</h1>
    <div class="teren"><img src="slike/mapa-iz-igre.webp" alt="Postojeća mapa igre, usmjerena na tvoju državu">
      <footer class="vijesti"><h3>Od prošlog poteza</h3><p>${g.vijesti[0]}. ${g.vijesti[1]}. ${g.vijesti[2]}.</p></footer></div>
    <aside class="red-odluka">${odluke.length ? `<h2>Za ovaj potez <span>${odluke.length} ${P.uz(odluke.length, 'odluka', 'odluke', 'odluka')}</span></h2>
      ${rokovi.map((r) => `<section><h3 class="${r === g.potez ? 'hitno' : ''}">${P.rokTekst(r)}</h3><ul>${odluke.filter((o) => o.rok === r).map(red).join('')}</ul></section>`).join('')}` : prazno}</aside></section>`;
};
