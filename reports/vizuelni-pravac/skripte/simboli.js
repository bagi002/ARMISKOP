// Taktički simboli: isti jezik okvira i oznaka koji igra već koristi na žetonima jedinica na mapi.
window.P = window.P || {};
const SIMBOLI = {
  vojska: 'M3 3L33 21M33 3L3 21', obrazovanje: 'M18 5l13 5-13 5-13-5zM11 12.500v5c4 2.5 10 2.5 14 0v-5', industrija: 'M6 19v-8l7 4v-4l7 4V5h5v14z',
  infrastruktura: 'M3 15C9 5 27 5 33 15zM11 10v9M18 8v11M25 10v9', spoljne: 'M18 4a8 8 0 100 16 8 8 0 000-16zM10 12h16M18 4c-5 5-5 11 0 16M18 4c5 5 5 11 0 16',
  budzeti: 'M18 4v6M18 10L7 19M18 10v9M18 10l11 9', generali: 'M18 4l2.4 5.3 5.8.6-4.4 3.9 1.3 5.7-5.1-3-5.1 3 1.3-5.7-4.4-3.9 5.8-.600z', nova: 'M18 5v14M9 12h18',
  raspored: 'M6 8h22l-4-4M30 16H8l4 4', baze: 'M18 12c4-7 13-5 13 0s-9 7-13 0-13-5-13 0 9 7 13 0z', funkcija: 'M18 4a4 4 0 100 8 4 4 0 000-8zM9 20c1-7 17-7 18 0',
  pakt: 'M4 12h9l-3-3M13 12l-3 3M32 12h-9l3-3M23 12l3 3M18 4v16', savez: 'M14 6a6 6 0 100 12 6 6 0 000-12zM22 6a6 6 0 100 12 6 6 0 000-12z'
};
P.simbol = (k, klasa = '') => `<svg class="simbol ${klasa}" viewBox="0 0 36 24" aria-hidden="true"><path d="${SIMBOLI[k]}"/></svg>`;
P.simbolSporazuma = (vrsta) => P.simbol({ Savez: 'savez', 'Trgovinski sporazum': 'raspored' }[vrsta] ?? 'pakt');
P.simbolOdluke = (o) => P.simbol(o.k === 'manjak' ? 'vojska' : o.k.startsWith('p') ? 'pakt' : 'funkcija');
