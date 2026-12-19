// Traka za pregled nije dio igre: bira pravac, boje, stanje podataka i način igre, i otvara sadašnji ekran za poređenje.
window.P = window.P || {};
const IZBORI = [
  ['pravac', 'Pravac', [['atlas', 'Terenski atlas'], ['dosije', 'Radni dosije']]],
  ['boje', 'Boje atlasa', [['zelena', 'Sadašnje'], ['maslina', 'Maslinaste']]],
  ['stanje', 'Podaci', [['puno', 'Popunjeno'], ['mirno', 'Bez odluke'], ['duga', 'Duga imena']]],
  ['igra', 'Igra', [['sp', 'Samostalna'], ['mp', 'Mrežna']]]
];
P.osvjeziPregled = () => {
  const { S } = P;
  const imaPrije = P.EKRANI.includes(S.ekran);
  document.getElementById('pregled').innerHTML = `${IZBORI.map(([k, ime, opcije]) => `<fieldset ${k === 'boje' && S.pravac !== 'atlas' ? 'disabled' : ''}><legend>${ime}</legend>${opcije.map(([v, t]) => `<button type="button" data-izbor="${k}:${v}" aria-pressed="${S[k] === v}">${t}</button>`).join('')}</fieldset>`).join('')}
    <button type="button" class="prije" data-prije aria-pressed="${S.prije}" ${imaPrije ? '' : 'disabled'}>${S.prije ? 'Zatvori sadašnji ekran' : 'Sadašnji ekran'}</button>`;
  const slika = document.getElementById('prije');
  slika.hidden = !S.prije || !imaPrije;
  if (!slika.hidden) slika.innerHTML = `<img src="slike/prije-${S.ekran}.webp" alt="Sadašnji ekran u izdanju 2.1.1">`;
};
P.postavi = (izmjene) => {
  const novo = 'stanje' in izmjene && izmjene.stanje !== P.S.stanje;
  Object.assign(P.S, izmjene);
  if (novo) { Object.assign(P.S, { odgovori: {}, udjeli: null, sacuvaniUdjeli: null, nacrt: {}, poruka: '', kasa: 'vojska', smjernica: 'budzeti', tab: 'smjernice', filter: 'sve', upit: '' }); P.sacuvano = {}; }
  P.crtaj();
};
document.getElementById('pregled').addEventListener('click', (d) => {
  const e = d.target.closest('button');
  if (!e) return;
  const izbor = e.dataset.izbor;
  if (izbor) { const [k, v] = izbor.split(':'); P.postavi({ [k]: v }); } else P.postavi({ prije: !P.S.prije });
  document.querySelector(izbor ? `[data-izbor="${izbor}"]` : '[data-prije]')?.focus();
});
// Adresa može zadati početno stanje, npr. index.html?pravac=dosije&stanje=duga&traka=0#odnosi
const upit = new URLSearchParams(location.search);
for (const [k, , opcije] of IZBORI) if (opcije.some(([v]) => v === upit.get(k))) P.S[k] = upit.get(k);
if (upit.get('traka') === '0') document.body.classList.add('bez-trake');
if (P.EKRANI.includes(location.hash.slice(1))) P.S.ekran = location.hash.slice(1);
P.crtaj();
