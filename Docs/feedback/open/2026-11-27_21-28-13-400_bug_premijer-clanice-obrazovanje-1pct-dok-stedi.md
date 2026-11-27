# [Bug] Premijer clanice drzi obrazovanje na 1% dok stedi za univerzitet

- Datum: 2026-11-27T21:28:13.400Z
- Tip: bug
- Stranica: /simulations/253/states/1156?tab=economy
- Simulacija: 253

## Problem

SR Slovenija (1156), doprinos KF 95%, `premier.budget` T42:
- "Obavezno pokriva 91% priliva" (doprinos → kasa Spoljni);
- ostatak 9% po zelji;
- Obrazovanje: **ostaje 1%** uz "stedi za: Novi univerzitet 150.000 EUR", zeljeno ~105k EUR, tezina 0.92;
- Industrija: 5%, tezina 2.7 (nezaposlenost ~62% × situacioni faktor).

`education.invest` T30–T44: spent=0, available raste sa ~18k na ~36k — nikad blizu 150k. Isti obrazac: SR Crna Gora (~17k), SR Makedonija (~38k); BiH ~78–104k posle 45 poteza i dalje ispod cijene.

U `budgetProposalService.ministryDesire`, dok ministar stedi (`plan.spent === 0`), `invests` ostaje false (direktiva probe gasi `investSurplus`). Visak priliva posle zelja ide ministarstvima koja "ulazu" (industrija), pa obrazovanje koje skuplja za univerzitet gubi i taj kanal. Udio 1% od priliva posle 95% doprinosa ne moze skupiti 150k u razumnom broju poteza.

## Predlog resenja

- Dok traje `savingDesire` za prvi univerzitet: obrazovanje dobija veci dio diskrecionog priliva (floor / prioritet nad industrjom pri 0 univerziteta), ili se tretira kao `invests` za water-filling viska.
- Ne racunati mali saldo kase (~20k) kao da "vec pokriva" zelju od 150k.
- Alternativa: savezni ministar prosvjete gradi prvi univerzitet u republici bez njega (povezano sa tiketom o stednji savezne prosvjete).
