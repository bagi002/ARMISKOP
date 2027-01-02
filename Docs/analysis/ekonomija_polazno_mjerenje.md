# Polazno mjerenje ekonomije (#1178)

Polazne vrijednosti za tikete reforme (#1161). Mjereno mjeračem `tools/mjerac-ekonomije`, kod `3d81298a` (dev, 2.31.0 sa
ispravkama), Balkanika 1945, AI u svim državama, sjemena 1 i 2, 200 poteza (do 1995), bez prekida i bez grešaka u AI fazama.

```bash
node tools/mjerac-ekonomije/mjeri.mjs --potezi 200 --sjemena 1,2 --izlaz ../polazno
```

## Poređenje sa analizom (poglavlje 8)

| Posljednji EUR | 1950 | 1960 | 1970 | 1980 | 1988 |
|---|---|---|---|---|---|
| Analiza | 0,19 | 0,17 | 0,16 | 0,14 | 0,15 |
| Mjerač, ponderisan prihodom | 0,20 | 0,24 | 0,17 | 0,15 | 0,16 |
| Mjerač, običan prosjek država | 0,73 | 0,25 | 0,17 | 0,16 | 0,15 |

| Rast prihoda, % godišnje | 1954–1960 | 1960–1968 | 1968–1978 | 1978–1988 |
|---|---|---|---|---|
| Analiza | 4,1 | 2,1 | 1,2 | 0,7 |
| Mjerač | 4,1 | 2,5 | 0,9 | 1,1 |

Slika je ista: rast padne sa oko 4 % na oko 1 %, a posljednji EUR je od 1970. oko 0,15. Poredi se ponderisana vrijednost.

Mogući uzroci razlika (nisu pojedinačno provjereni):

- analiza je mjerila 2.31.0, a ovo stanje ima i kasnije ispravke (#1164, #1168, #1169);
- proba je ponude hvatala u potezu premijera, sa ratnim popustom i budžetom sa stanjem kasa; mjerač ih računa jednom godišnje,
  sa mirnodopskim popustom i budžetom jednakim godišnjem prihodu;
- način na koji je analiza spajala države nije sačuvan. Običan prosjek 1950. diže Albanija (3,88), zato je mjerilo ponderisano;
- mjerač obračunava bitke po predlogu igre, a proba ih nije vodila.

## Po državi (prosjek dva sjemena; prihod u milionima EUR)

| Država | Prihod 1950 | Prihod 1970 | Prihod 1988 | EUR 1970 | EUR 1988 | Inženjera 1970 | Inženjera 1988 | Vojni poeni 1988 | Trošak vojske 1988 (mil.) |
|---|---|---|---|---|---|---|---|---|---|
| FNR Jugoslavija | 10,64 | 18,04 | 23,48 | 0,09 | 0,13 | 908 | 1436 | 24266 | 1,55 |
| NR Bugarska | 4,63 | 8,30 | 9,00 | 0,17 | 0,14 | 728 | 1013 | 19289 | 0,88 |
| Kraljevina Grčka | 4,60 | 9,03 | 9,96 | 0,22 | 0,18 | 734 | 1079 | 13126 | 0,91 |
| NR Albanija | 0,70 | 1,49 | 1,47 | 0,10 | 0,06 | 38 | 47 | 12821 | 0,58 |
| NR Rumunija | 10,03 | 18,42 | 21,86 | 0,21 | 0,16 | 1327 | 1638 | 23438 | 2,13 |
| Mađarska | 3,78 | 7,73 | 9,71 | 0,21 | 0,23 | 426 | 837 | 15446 | 1,78 |

Svi prihodi su od poreza i fabrika; kompanija, naučnih centara i tehnologije još nema. Inženjeri rade u fabrikama i vladi,
nezaposlenih nema, a limita mjesta nema.

Ukupan prihod: 34,4 (1950), 50,9 (1960), 63,0 (1970), 69,4 (1980), 75,5 (1988), 80,8 (1995). Posljednji EUR 1995: 0,17.

**Pažnja pri čitanju poslije 1988.** U devedesetim se SFRJ raspada, a ne isto u oba sjemena (9 odnosno 11 država 1995). Red
države koja postoji samo u jednom sjemenu je vrijednost tog sjemena, pa se redovi ne sabiraju u ukupan prihod. Za poređenje
tiketa koristiti godine do 1988.

Trajanje: oko 30 minuta za 200 poteza (dva sjemena paralelno); 40 poteza oko 3 minuta, `--kratko` (16 poteza) oko 1 minut.
