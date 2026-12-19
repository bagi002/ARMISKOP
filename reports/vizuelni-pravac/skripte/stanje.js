// Radnje, adresa ekrana i iscrtavanje. Fokus i pomak lista ostaju na istom mjestu poslije svake izmjene.
window.P = window.P || {};
P.EKRANI = ['srediste', 'odnosi', 'ekonomija', 'odbrana'];
P.trenutniUlaz = () => {
  const { S } = P;
  if (S.ekran === 'ostalo') return P.meni.find((m) => m.ime === S.ostalo.ime || m.stavke?.some((s) => s.ime === S.ostalo.ime && s.tiket === S.ostalo.tiket))?.k;
  return { srediste: 'srediste', odnosi: 'drzava', ekonomija: 'drzava', odbrana: 'vojska' }[S.ekran];
};
P.stavkaMenija = (s, klasa = 'stavka') => {
  const tu = P.S.ekran === (s.ekran ?? 'ostalo') && (s.ekran || P.S.ostalo?.ime === s.ime);
  return P.dugme(s.ekran ? `idi:${s.ekran}` : `ostalo:${s.ime}:${s.tiket}`, s.ime, klasa, tu ? 'aria-current="page"' : '');
};
P.idi = (ekran, izmjene = {}) => {
  Object.assign(P.S, { ekran, meni: null, poruka: '', iz: null }, izmjene);
  if (P.EKRANI.includes(ekran)) history.pushState({}, '', `#${ekran}`);
  P.crtaj();
  (document.querySelector('#igra main h1') ?? document.querySelector('#igra main'))?.focus?.({ preventScroll: true });
};
const radnje = {
  idi: (e) => P.idi(e),
  ostalo: (ime, tiket) => P.idi('ostalo', { ostalo: { ime, tiket: Number(tiket) } }),
  nazad: () => { P.idi('srediste'); document.querySelector('#igra [data-a^="otvori"]')?.focus(); },
  meni: (k) => { P.S.meni = P.S.meni === k ? null : k; },
  otvori: (k) => {
    const o = P.odluke().find((x) => x.k === k);
    if (o.vodi === 'vlada') return P.idi('ostalo', { ostalo: { ime: 'Vlada', tiket: 635 } });
    return P.idi(o.vodi, { iz: 'srediste', ...(o.drzava ? { drzava: o.drzava, filter: 'sve', upit: '' } : { kasa: P.manjak().k }) });
  },
  drzava: (id) => { P.S.drzava = Number(id); if (P.S.ekran !== 'odnosi') P.idi('odnosi', { iz: 'srediste', filter: 'sve', upit: '' }); },
  filter: (k) => { P.S.filter = k; },
  odgovor: (id, sta) => { P.S.odgovori[id] = sta; },
  kasa: (k) => { P.S.kasa = k; P.S.poruka = ''; },
  kasaVojska: () => P.idi('ekonomija', { kasa: 'vojska' }),
  nacrtIz: (k) => { P.S.udjeli = P.nacrtIz(k); },
  odbaciUdjele: () => { P.S.udjeli = null; },
  sacuvajUdjele: () => { P.S.sacuvaniUdjeli = P.S.udjeli; P.S.udjeli = null; P.S.poruka = 'udjeli'; },
  smjernica: (k) => { P.S.smjernica = k; P.S.poruka = ''; },
  tab: (k) => { P.S.tab = k; },
  param: (kljuc, v) => { P.S.nacrt[kljuc] = v === '1'; P.S.poruka = ''; },
  korak: (kljuc, smjer) => {
    const [sk, pk] = kljuc.split('.');
    const s = P.odbrana.smjernice.find((x) => x.k === sk);
    const p = s.parametri.find((x) => x.k === pk);
    P.S.nacrt[kljuc] = Math.min(p.max, Math.max(p.min, P.uNacrtu(s, p) + Number(smjer) * p.korak));
    P.S.poruka = '';
  },
  sacuvajNacrt: (k) => {
    const s = P.odbrana.smjernice.find((x) => x.k === k);
    P.pravila(s).forEach((p) => { P.sacuvano[`${k}.${p.k}`] = P.uNacrtu(s, p); });
    P.S.poruka = 'nacrt';
  },
  odbaciNacrt: (k) => { const s = P.odbrana.smjernice.find((x) => x.k === k); P.pravila(s).forEach((p) => { P.S.nacrt[`${k}.${p.k}`] = P.vazi(s, p); }); },
  potez: () => { if (P.S.igra === 'mp') P.S.spreman = !P.S.spreman; else P.obavijesti('Proba ne obračunava potez.'); },
  proba: (tekst) => P.obavijesti(tekst)
};
P.obavijesti = (tekst) => { const o = document.getElementById('obavijest'); o.textContent = tekst; o.hidden = false; clearTimeout(P.sat); P.sat = setTimeout(() => { o.hidden = true; }, 2600); };
P.radi = (zapis) => { const [ime, ...arg] = zapis.split(':'); radnje[ime](...arg); P.crtaj(); };

P.crtaj = () => {
  const { S } = P;
  const igra = document.getElementById('igra');
  const fokus = document.activeElement?.closest?.('#igra [data-f]')?.dataset.f;
  const kursor = fokus === 'trazi' ? document.activeElement.selectionStart : null;
  const pomaci = Object.fromEntries([...igra.querySelectorAll('[data-k]')].map((e) => [e.dataset.k, e.scrollTop]));
  const pravac = S.pravac === 'dosije' ? Dosije : Atlas;
  // Komandni sto dijeli provjerenu kompoziciju Atlasa; komanda.css mu daje boje i slova, a dubina.css slojeve.
  document.body.dataset.pravac = S.pravac === 'dosije' ? 'dosije' : 'atlas';
  document.body.dataset.izgled = S.pravac;
  document.body.toggleAttribute('data-dubina', S.pravac === 'komanda');
  document.body.dataset.ekran = S.ekran;
  igra.innerHTML = pravac.okvir(S.ekran === 'ostalo' ? P.ostalo() : pravac[S.ekran]());
  igra.querySelectorAll('h1').forEach((h) => { h.tabIndex = -1; });
  igra.querySelectorAll('[data-k]').forEach((e) => { e.scrollTop = pomaci[e.dataset.k] ?? 0; });
  if (fokus) {
    const isti = [...igra.querySelectorAll('[data-f]')].find((e) => e.dataset.f === fokus);
    isti?.focus({ preventScroll: true });
    if (kursor !== null) isti?.setSelectionRange(kursor, kursor);
    if (!isti) (igra.querySelector('.klizi .radnje button, .klizi footer button, aside .radnje button') ?? igra.querySelector('main h1'))?.focus({ preventScroll: true });
  }
  P.osvjeziPregled?.();
};
document.addEventListener('click', (d) => {
  const e = d.target.closest('#igra [data-a]');
  if (e) return P.radi(e.dataset.a);
  if (P.S.meni && !d.target.closest('.odredista')) { P.S.meni = null; P.crtaj(); }
});
document.addEventListener('input', (d) => { if (d.target.id === 'trazi') { P.S.upit = d.target.value; P.crtaj(); } });
document.addEventListener('keydown', (d) => {
  if (d.key !== 'Escape' || !P.S.meni) return;
  const k = P.S.meni;
  P.S.meni = null; P.crtaj();
  document.querySelector(`#igra [data-f="meni:${k}"]`)?.focus();
});
window.addEventListener('popstate', () => { const e = location.hash.slice(1); P.S.ekran = P.EKRANI.includes(e) ? e : 'srediste'; P.S.meni = null; P.crtaj(); });
