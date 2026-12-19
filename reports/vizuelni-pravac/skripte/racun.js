// Zajednički račun: oba pravca prikazuju iste vrijednosti izvedene iz istog stanja.
window.P = window.P || {};
P.S = {
  pravac: 'atlas', boje: 'zelena', igra: 'sp', stanje: 'puno', ekran: 'srediste', ostalo: null, iz: null, meni: null, prije: false,
  drzava: 1227, kasa: 'vojska', smjernica: 'budzeti', filter: 'sve', upit: '', tab: 'smjernice',
  odgovori: {}, udjeli: null, sacuvaniUdjeli: null, nacrt: {}, spreman: false, poruka: ''
};

P.broj = (n) => Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+$)/g, '.');
P.eur = (n) => `${n < 0 ? '−' : ''}${P.broj(n)}`;
// Oblik imenice uz broj: 1 odluka, 2 odluke, 5 odluka.
P.uz = (n, jedan, dva, pet) => (n % 10 === 1 && n % 100 !== 11 ? jedan : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? dva : pet);
P.znak = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${String(Math.abs(n)).replace('.', ',')}`;
P.ime = (id) => {
  if (P.S.stanje === 'duga' && P.dugaImena[id]) return P.dugaImena[id];
  return id === P.partija.drzavaId ? P.partija.drzava : P.drzave.find((d) => d.id === id)?.ime;
};
P.ministar = () => (P.S.stanje === 'duga' ? P.dugaImena.ministar : P.odbrana.nosilac);
P.nivo = (v) => (v >= 50 ? 'Prijateljski' : v >= 15 ? 'Dobri' : v >= -15 ? 'Neutralni' : v >= -50 ? 'Hladni' : 'Neprijateljski');

// Obračun po kasama.
P.sacuvaniUdjeli = () => P.S.sacuvaniUdjeli
  ?? Object.fromEntries(P.kase.map((x) => [x.k, P.S.stanje === 'mirno' ? { vojska: 20, obrazovanje: 37 }[x.k] ?? x.udio : x.udio]));
P.ukupanPrihod = () => P.prihodi.reduce((z, x) => z + x[1], 0);
P.obracun = (udjeli = P.sacuvaniUdjeli()) => P.kase.map((x) => {
  const priliv = Math.round((P.ukupanPrihod() * udjeli[x.k]) / 100);
  const obaveze = x.obaveze.reduce((z, o) => z + o[1], 0);
  // Isto pravilo kao stateBudgetMinimumPolicy: udio prihoda koji pokriva obaveze koje stanje kase ne pokriva.
  const minimum = Math.ceil((Math.max(0, obaveze - x.stanje) / P.ukupanPrihod()) * 100);
  return { ...x, udio: udjeli[x.k], priliv, dug: obaveze, poslije: x.stanje + priliv - obaveze, minimum };
});
P.zbir = (redovi) => redovi.reduce((z, r) => ({ stanje: z.stanje + r.stanje, priliv: z.priliv + r.priliv, dug: z.dug + r.dug, poslije: z.poslije + r.poslije }), { stanje: 0, priliv: 0, dug: 0, poslije: 0 });
P.manjak = () => P.obracun().find((r) => r.poslije < 0);
// Nacrt: kasa u manjku dobija svoj minimum, a razlika se uzima iz jedne izabrane kase.
P.nacrtIz = (davalac) => {
  const m = P.manjak();
  const u = { ...P.sacuvaniUdjeli() };
  const razlika = m.minimum - u[m.k];
  return { ...u, [m.k]: m.minimum, [davalac]: u[davalac] - razlika };
};
P.davaoci = () => {
  const m = P.manjak();
  return m ? P.obracun().filter((r) => r.k !== m.k && r.udio - (m.minimum - m.udio) >= r.minimum) : [];
};

// Ponude i registar država.
P.otvorenePonude = () => (P.S.stanje === 'mirno' ? [] : P.ponude.filter((p) => !P.S.odgovori[p.id]));
P.ponudaOd = (id) => P.otvorenePonude().find((p) => p.od === id);
P.odgovorenaOd = (id) => P.ponude.find((p) => p.od === id && P.S.odgovori[p.id]);
P.sporazumi = (d) => {
  const nova = P.ponude.find((p) => p.od === d.id && P.S.odgovori[p.id] === 'da');
  return nova ? [{ vrsta: nova.vrsta, od: P.partija.potez, do: P.partija.potez + nova.trajanje }, ...d.sporazumi] : d.sporazumi;
};
P.filteri = [
  ['sve', 'Sve', () => true], ['ceka', 'Čeka tebe', (d) => P.ponudaOd(d.id)], ['sporazum', 'Sporazumi', (d) => P.sporazumi(d).length], ['susjed', 'Susjedi', (d) => d.susjed]
];
P.registar = () => {
  const f = P.filteri.find((x) => x[0] === P.S.filter)?.[2] ?? (() => true);
  const bez = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'dj');
  return P.drzave.filter((d) => f(d) && bez(P.ime(d.id)).includes(bez(P.S.upit)))
    .sort((a, b) => Number(Boolean(P.ponudaOd(b.id))) - Number(Boolean(P.ponudaOd(a.id))) || b.odnos - a.odnos);
};

// Smjernice Odbrane: izmijenjen je parametar čiji se nacrt razlikuje od važeće vrijednosti.
P.sacuvano = {};
P.vazi = (s, p) => P.sacuvano[`${s.k}.${p.k}`] ?? p.vazi;
P.uNacrtu = (s, p) => {
  const kljuc = `${s.k}.${p.k}`;
  if (P.S.nacrt[kljuc] !== undefined) return P.S.nacrt[kljuc];
  return P.S.stanje === 'mirno' || p.nacrt === undefined ? P.vazi(s, p) : p.nacrt;
};
P.pravila = (s) => [{ k: 'ukljucena', ime: 'Smjernica je uključena', vazi: s.aktivna }, ...s.parametri];
P.izmjene = (s) => P.pravila(s).filter((p) => P.uNacrtu(s, p) !== P.vazi(s, p));
P.vrijednost = (v, mj) => (v === true ? 'Da' : v === false ? 'Ne' : `${String(v).replace('.', ',')}${mj === '%' ? '%' : mj ? ` ${mj}` : ''}`);
P.ostatakKase = (udio) => {
  const priliv = P.obracun().find((r) => r.k === 'vojska').priliv;
  const ostaje = Math.round((priliv * udio) / 100);
  return { priliv, ostaje, vojskama: priliv - ostaje };
};

// Red odluka u Središtu, po roku.
P.odluke = () => {
  const t = P.partija.potez;
  if (P.S.stanje === 'mirno') return [];
  const m = P.manjak();
  return [
    m && { k: 'manjak', rok: t, naslov: `Kasa ${m.ime} ide u minus`, posljedica: `Obaveze su veće od novca za ${P.broj(m.poslije)} EUR. Ostale kase su u plusu.`, kratko: `Nedostaje ${P.broj(m.poslije)} EUR za obaveze`, radnja: 'Otvori obračun', vodi: 'ekonomija' },
    { k: 'spoljni', rok: t + 1, naslov: 'Upražnjeno Ministarstvo spoljnih poslova', posljedica: 'Mjesto je prazno od penzionisanja (Ognjen Babić). Resor ne daje bonus dok ne imenuješ nosioca.', kratko: 'Resor ne daje bonus bez nosioca', radnja: 'Otvori Vladu', vodi: 'vlada' },
    { k: 'unutra', rok: t + 1, naslov: 'Upražnjeno Ministarstvo unutrašnjih poslova', posljedica: 'Mjesto je prazno od penzionisanja (Mina Popović). Resor ne daje bonus dok ne imenuješ nosioca.', kratko: 'Resor ne daje bonus bez nosioca', radnja: 'Otvori Vladu', vodi: 'vlada' },
    ...P.otvorenePonude().map((p) => ({ k: `p${p.id}`, rok: p.rok, drzava: p.od, naslov: `${p.vrsta}: ${P.ime(p.od)}`, posljedica: `Važi ${p.trajanje} poteza i podiže odnos za 1 po potezu. Bez odgovora ponuda ističe.`, kratko: `${p.trajanje} poteza, odnos raste za 1 po potezu`, radnja: 'Otvori pregovore', vodi: 'odnosi' }))
  ].filter(Boolean);
};
P.rokTekst = (rok) => (rok === P.partija.potez ? 'Do kraja ovog poteza' : `Do poteza ${rok}`);
P.sljedeciRok = () => Math.min(...P.drzave.flatMap((d) => d.sporazumi.map((s) => s.do)).filter(Boolean));
