// Terenski atlas, Ekonomija: nalaz u naslovu, tabela kasa kao obračun, uzrok i sljedeći korak desno.
window.P = window.P || {};
window.Atlas = window.Atlas || {};
Atlas.nalaz = (redovi, zbir) => {
  const m = P.manjak();
  if (P.S.udjeli) return 'Nacrt raspodjele pokriva sve obaveze';
  if (m) return `Kasi ${m.ime} nedostaje ${P.broj(m.poslije)} EUR`;
  return `Sve kase pokrivaju obaveze, ostaje ${P.eur(zbir.poslije)} EUR`;
};
// Jedna traka pokazuje kako se priliv dijeli; ista boja stoji uz ime kase u tabeli.
Atlas.podjela = (redovi) => `<div class="podjela" role="img" aria-label="Podjela priliva: ${redovi.map((r) => `${r.ime} ${r.udio}%`).join(', ')}">${redovi.map((r) => `<span data-kasa="${r.k}" style="flex-grow:${r.udio}">${r.udio >= 5 ? `${r.udio}%` : ''}</span>`).join('')}</div>`;
Atlas.kase = (redovi, nacrt) => {
  const z = P.zbir(redovi);
  const stari = P.obracun();
  return `<table class="kase"><thead><tr><th>Kasa</th><th class="broj">Udio priliva</th><th class="broj">U kasi sada</th><th class="broj">+ Stiže</th><th class="broj">− Obaveze</th><th class="broj">= Poslije obračuna</th></tr></thead><tbody>
    ${redovi.map((r, i) => {
    const mijenja = nacrt && r.udio !== stari[i].udio;
    return `<tr class="${r.k === P.S.kasa ? 'izabran' : ''} ${r.poslije < 0 ? 'manjak' : ''}" data-a="kasa:${r.k}"><th scope="row">${P.dugme(`kasa:${r.k}`, `<span class="znamenje" data-kasa="${r.k}">${P.simbol(r.k)}</span>${r.ime}`, 'red', r.k === P.S.kasa ? 'aria-current="true"' : '')}</th>
      <td class="broj">${mijenja ? `<s>${stari[i].udio}%</s> <b class="novo">${r.udio}%</b>` : `${r.udio}%`}</td><td class="broj">${P.eur(r.stanje)}</td><td class="broj">${P.eur(r.priliv)}</td><td class="broj">${P.eur(r.dug)}</td>
      <td class="broj poslije">${r.poslije < 0 ? P.ikona('pazi') : ''}${mijenja ? `<s>${P.eur(stari[i].poslije)}</s> ` : ''}<b>${P.eur(r.poslije)}</b></td></tr>`;
  }).join('')}</tbody>
    <tfoot><tr><th scope="row">Cijela država</th><td class="broj">100%</td><td class="broj">${P.eur(z.stanje)}</td><td class="broj">${P.eur(z.priliv)}</td><td class="broj">${P.eur(z.dug)}</td><td class="broj poslije"><b>${P.eur(z.poslije)}</b></td></tr></tfoot></table>`;
};
Atlas.uzrok = (redovi) => {
  const r = redovi.find((x) => x.k === P.S.kasa);
  const m = P.manjak();
  const stavke = `<ul class="spisak">${r.obaveze.map(([ime, iznos]) => `<li><span>${ime}</span><b>${P.broj(iznos)}</b></li>`).join('') || '<li><span class="tiho">Nema obaveza u sljedećem obračunu</span></li>'}</ul>`;
  if (P.S.udjeli) {
    return `<h2>Pregled izmjene</h2><p>Vojska dobija ${P.S.udjeli.vojska}% priliva. Poslije obračuna nijedna kasa nije u minusu.</p><div class="radnje uspravno">${P.dugme('sacuvajUdjele', 'Sačuvaj raspodjelu', 'glavno')}${P.dugme('odbaciUdjele', 'Odbaci nacrt', 'sporedno')}</div><h3>Obaveze kase ${r.ime}</h3>${stavke}`;
  }
  if (m && r.k === m.k) {
    const razlika = m.minimum - m.udio;
    return `<h2>Zašto nedostaje novac</h2><p>Vojska dobija ${m.udio}% priliva, ${P.broj(m.priliv)} EUR. Njene obaveze su ${P.broj(m.dug)} EUR.</p>${stavke}
      <h3>Sljedeći korak</h3><p>Podigni Vojsku na ${m.minimum}%. Razliku od ${razlika}% uzmi iz:</p>
      <div class="davaoci">${P.davaoci().map((d) => P.dugme(`nacrtIz:${d.k}`, `<strong>${d.ime}</strong><span>${d.udio}% → ${d.udio - razlika}%</span>`, 'davalac')).join('')}</div>`;
  }
  return `<h2>${r.ime}</h2><p>Dobija ${r.udio}% priliva. Poslije obračuna ostaje ${P.eur(r.poslije)} EUR.</p>${P.S.poruka === 'udjeli' ? `<p class="uspjeh" role="status">${P.ikona('kvaka')}Raspodjela je sačuvana i važi od sljedećeg obračuna.</p>` : ''}<h3>Obaveze</h3>${stavke}${m ? P.dugme(`kasa:${m.k}`, `Pogledaj manjak kase ${m.ime}`, 'sporedno') : ''}${P.S.poruka === 'udjeli' ? P.dugme('nazad', 'Nazad u Središte', 'glavno') : ''}`;
};
Atlas.razrada = (zbir) => {
  const obaveze = P.kase.flatMap((k) => k.obaveze).sort((a, b) => b[1] - a[1]);
  const kolona = (naslov, stavke, ukupno, znak) => `<section><h3>${naslov} <b>${znak}${P.broj(ukupno)}</b></h3><ul class="spisak">${stavke.map(([ime, n]) => `<li><span>${ime}</span><b>${P.broj(n)}</b></li>`).join('')}</ul></section>`;
  return `<div class="dva">${kolona('Odakle stiže', P.prihodi, zbir.priliv, '+')}${kolona('Šta se plaća', obaveze, zbir.dug, '−')}</div>`;
};
Atlas.ekonomija = () => {
  const redovi = P.obracun(P.S.udjeli ?? undefined);
  const zbir = P.zbir(redovi);
  const razrada = Atlas.razrada(zbir);
  return `<section class="ekonomija"><div class="lijevo klizi" data-k="kase"><header class="glava"><div><h1 class="${P.manjak() && !P.S.udjeli ? 'los' : ''}">${Atlas.nalaz(redovi, zbir)}</h1><p class="uvod">Procjena obračuna na kraju poteza ${P.partija.potez}. Svi iznosi su u EUR.</p></div></header>${Atlas.podjela(redovi)}
    ${Atlas.kase(redovi, Boolean(P.S.udjeli))}${razrada}</div>
    <aside class="klizi" data-k="uzrok">${Atlas.uzrok(redovi)}</aside></section>`;
};
