# Završno mjerenje reforme ekonomije (#1189)

Mjereno 2.1.2027. mjeračem `tools/mjerac-ekonomije` na `dev` sa cijelom reformom (do #1186), Balkanika 1945, AI u svim
državama, sjemena 1 i 2, 200 poteza (do 1995). Polazne brojke su u [`ekonomija_polazno_mjerenje.md`](ekonomija_polazno_mjerenje.md).

## Ishod

**Kritičnih grešaka nema.** Partije su došle do kraja bez prekida i bez grešaka u AI fazama. Po odluci vlasnika (#1189) u
završnoj fazi se ispravljaju samo kritične greške, pa brojke pravila nisu mijenjane. Nekritični nalazi imaju svoje tikete.

## Prije i poslije (prosjek dva sjemena, milioni EUR)

| Mjerilo | Prije (`3d81298a`) | Poslije |
|---|---|---|
| Prihod svih država 1950 / 1970 / 1988 | 34,4 / 63,0 / 75,5 | 34,4 / 69,4 / 117,4 |
| Rast % godišnje 1954–60 / 60–68 / 68–78 / 78–88 | 4,1 / 2,5 / 0,9 / 1,1 | 4,5 / 2,9 / 2,6 / 3,2 |
| Posljednji EUR 1950 / 60 / 70 / 80 / 88 | 0,20 / 0,24 / 0,17 / 0,15 / 0,16 | 0,10 / 0,09 / 0,06 / 0,15 / 0,20 |
| Udio razvojnih kompanija u prihodu 1988 | nema ih | oko 8 % (SFRJ i Albanija 0 %) |
| Vojni poeni 1988 | 108.400 | 123.700 (+14 %) |
| Trošak vojske 1988 | 7,8 | 9,7 (+24 %) |
| Inženjeri 1988 | 6050 | oko 5700 |
| Albanija: prihod / posljednji EUR 1988 | 1,47 / 0,06 | 1,35 / 0,03–0,07 |

Fabrike i porez i dalje nose najveći dio prihoda (analiza je u probi imala 66 % od kompanija). Posljednji EUR 1995: 0,22
(prije 0,17). U obje partije bilo je po pet ratova, svi od raspada SFRJ 1990–1991; broj ratova i jedinica nije upoređen, jer
ga polazno mjerenje nema.

## Prelazak započete partije

Partija je odigrana na verziji 2.31.1 (`main`) do poteza 100 (1970), kopirana i nastavljena na novim pravilima do poteza 140
(1980). Nije bilo grešaka ni skoka: prihod svih država 62,7 (1970) → 64,2 → 67,7 → 68,6 → 71,4 → … → 78,0 (1980), a vojni
poeni i broj inženjera mijenjaju se postepeno. Proba je bez servera i ekrana; stvarnu aktivnu partiju provjerava #1207.

## Uslovi preneseni iz drugih tiketa

| Uslov | Ishod | Tiket |
|---|---|---|
| Nijedan perk iz para preko 80 % (#1182) | **Nije ispunjen:** 99 %, 98 % i 82 %. Zbir uključuje i jednu dodatnu partiju na scenariju 1997 | #1215 |
| Bez skoka nivoa poslije raspada konfederacije (#1183) | Skoka nema, ali ostatak SFRJ naglo gubi nivoe | #1221 |
| AI poslije upozorenja ulaže u nešto novo (#1184) | Sljedeća procjena je „nova“ u 34 i 32 % slučajeva poslije upozorenja i 32 i 24 % bez njega, pa učinak nije jasan | komentar na #1189 |
| Nijedna vrsta kompanija preko 40 % 1985. (#1186) | Konstruktorski biro 42 % (sjeme 1) i 35 % (sjeme 2) | #1220 |
| Posljednji EUR i prihod pojedinih država (#1179, #1180) | Od 1980. bolji nego prije, 1950–1970. slabiji | #1218, #1217 |
| Grane (#1185) | Računarstvo i vojna tehnika nisu nigdje najbolji; najbolja do 3,0 puta srednje (provjereno samo 1995) | #1219 |

Uz to: SFRJ gotovo ne gradi razvojne kompanije (#1216).

## Nije provjereno

- Ekrani i server; partije su igrane bez njih.
- Scenariji osim Balkanike 1945 (nisu zvanično podržani).
- Grane za 1955, 1970. i 1985, uticaj medicine i energetike posebno, i broj jedinica.
- Više od dva sjemena.
