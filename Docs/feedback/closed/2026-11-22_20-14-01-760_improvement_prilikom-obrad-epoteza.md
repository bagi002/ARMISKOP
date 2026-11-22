# [Unapredjenje] Prilikom obrad epoteza

- Datum: 2026-11-22T20:14:01.760Z
- Tip: improvement
- Stranica: /simulations/245
- Simulacija: 245

## Problem

NEkas e doks e obradjuje potez pojavi prozor prkeo cijeloga ekrana na kom pise kao nekis at pescani ili kakva vec animacija msilsi d aje prikladna i psie obrada poteza

## Predlog resenja

(nema)

## Sta je uradjeno

- Uzrok: tokom obracuna (oko 18 s) jedini znak je bio tekst na dugmetu.
- Fix (REQ-SW-666): ekran preko cijele igre "Obrada poteza" sa animiranim pjescanim satom; blokira klik i precice, radi u GM, Single player i Multiplayeru, nestaje kada obracun zavrsi ili padne.
- Provjera: testovi statusa processing i staticki render komponente u headless Chrome-u. Tok u pokrenutoj igri nije provjeren.
- Datum: 2026-11-22
