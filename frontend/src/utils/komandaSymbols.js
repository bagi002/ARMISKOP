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
  prolaz: 'M4 12h26l-6-6M30 12l-6 6M13 5v3M13 16v3',
  stablo: 'M13 2h10v6H13zM18 8v8M6 16v-4h24v4M2 16h8v6H2zM14 16h8v6h-8zM26 16h8v6h-8z',
  karta: 'M4 5l9-2 10 3 9-2v15l-9 2-10-3-9 2zM13 3v15M23 6v15',
  spisak: 'M4 5h5M13 5h19M4 12h5M13 12h19M4 19h5M13 19h19',
  premjesti: 'M3 12h23M19 5l7 7-7 7M32 4v16',
  prostor: 'M8 7l12-4 12 6-4 10-15 2-9-7zM16 12h4M18 10v4',
  formacija: 'M4 4h28v16H4zM18 8v8M14 12h8',
  rezerva: 'M4 4h28v16H4zM12 9l6 6 6-6',
  aktiviraj: 'M4 4h28v16H4zM12 15l6-6 6 6',
  popuna: 'M7 20h22M18 3v12M12 10l6 6 6-6',
  modernizuj: 'M10 13l8-8 8 8M10 20l8-8 8 8',
  izmjena: 'M9 20l2-6L24 3l5 4-13 11zM21 6l5 4',
  reorganizacija: 'M4 8h20l-5-5M32 16H12l5 5',
  jos: 'M7 12h3M17 12h3M27 12h3',
  zakljucano: 'M10 11h16v9H10zM13 11V8a5 5 0 0110 0v3M18 14v3',
  otkljucano: 'M10 11h16v9H10zM13 11V6a5 5 0 0110 0M18 14v3',
  filter: 'M8 4h20l-8 9v7l-4 2v-9z',
  kreni: 'M4 12h25M21 5l8 7-8 7',
  napadni: 'M18 4a8 8 0 100 16 8 8 0 000-16zM18 1v7M18 16v7M7 12h7M22 12h7',
  garnizon: 'M7 21V7h5v3h4V7h4v3h4V7h5v14zM16 21v-5h4v5',
  baza: 'M18 3v18M6 13l12-5 12 5M13 20l5-3 5 3',
  ubitku: 'M6 4l16 16M30 4L14 20M9 21l5-5M27 21l-5-5'
});

const TREATY_SYMBOLS = Object.freeze({ alliance: 'savez', trade: 'raspored', non_aggression: 'pakt', passage: 'prolaz' });

function treatySymbol(kind) {
  return TREATY_SYMBOLS[kind] ?? 'pakt';
}

export { KOMANDA_SYMBOLS, treatySymbol };
