# [Unapredjenje] Obavestenje

- Datum: 2026-11-22T22:16:55.918Z
- Tip: improvement
- Stranica: /simulations/245/states/1059?tab=relations&with=1061
- Simulacija: 245

## Problem

Hocu da drzava kada joj ponudim nekis porazum odbijen ili prihvacen u roku 2, 3 poteza koliko god bilo ali hocu da nemzoe d ane odgovori i d ami mora doci obavestenje

## Predlog resenja

(nema)

## Sta je uradjeno

- Uzrok: AI drzava je vec odgovarala na ponudu u sljedecem obracunu (a igrac/GM imao rok od 2 poteza, posle cega ponuda istice), ali posiljalac nije dobijao nikakvo obavjestenje o ishodu - morao je sam da trazi ponudu u istoriji Odnosa.
- Fix: REQ-SW-681 — na kraju svakog obracuna poteza, za svaku ponudu drzave igraca (sporazum, ultimatum, poziv saveznika) koja je prihvacena, odbijena ili istekla, igrac dobija tacno jednu depesu "treaty_offer_answer" (vrsta ponude, primalac, ishod, potez) koja iskače kao ostale depese i zatvara se sa "Procitano". Nijedna ponuda ne ostaje bez ishoda: AI odgovara u sljedecem potezu, ostali najkasnije za 2 poteza (istek). Poruka posle slanja ponude to i objasnjava.
- Datum: 2026-11-22
