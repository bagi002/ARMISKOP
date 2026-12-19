// Taktički simboli Komandnog stola (REQ-SW-1284): linije u okviru 36 × 24, isti jezik kao žetoni jedinica na mapi.
// Simbol je uvijek uz naziv, pa je sakriven od čitača ekrana.
const KOMANDA_SYMBOLS = Object.freeze({
  vojska: 'M3 3L33 21M33 3L3 21',
  obrazovanje: 'M18 5l13 5-13 5-13-5zM11 12.5v5c4 2.5 10 2.5 14 0v-5',
  industrija: 'M6 19v-8l7 4v-4l7 4V5h5v14z',
  infrastruktura: 'M3 15C9 5 27 5 33 15zM11 10v9M18 8v11M25 10v9',
  spoljne: 'M18 4a8 8 0 100 16 8 8 0 000-16zM10 12h16M18 4c-5 5-5 11 0 16M18 4c5 5 5 11 0 16',
  funkcija: 'M18 4a4 4 0 100 8 4 4 0 000-8zM9 20c1-7 17-7 18 0',
  raspored: 'M6 8h22l-4-4M30 16H8l4 4',
  pakt: 'M4 12h9l-3-3M13 12l-3 3M32 12h-9l3-3M23 12l3 3M18 4v16',
  savez: 'M14 6a6 6 0 100 12 6 6 0 000-12zM22 6a6 6 0 100 12 6 6 0 000-12z',
  prolaz: 'M4 12h26l-6-6M30 12l-6 6M13 5v3M13 16v3'
});

const TREATY_SYMBOLS = Object.freeze({ alliance: 'savez', trade: 'raspored', non_aggression: 'pakt', passage: 'prolaz' });

function treatySymbol(kind) {
  return TREATY_SYMBOLS[kind] ?? 'pakt';
}

export { KOMANDA_SYMBOLS, treatySymbol };
