# [Bug] Industrija SR BiH ne cuva nivoe fabrika zbog gladne kase

- Datum: 2026-11-27T21:28:14.500Z
- Tip: bug
- Stranica: /simulations/253/states/1158?tab=government
- Simulacija: 253

## Problem

SR Bosna i Hercegovina (1158), `industry.invest` T40 i T44 — `keep_level` skipovi tipa:
- "Tekstilni kombinat Kristal (Banja Luka) ulazi u pad nivoa: cuvanje kosta 4.200 EUR, ostalo je samo 2.007 EUR"
- isto za Prijedor, Tuzla, Zenica, Zvornik, Bihac…

Stanje kasa (posle T45): Industrija ~2.008 EUR, Infrastruktura ~1.388 EUR, Spoljni ~71.356 EUR, Obrazovanje ~104.757 EUR. Budzetski udjeli: Spoljni 93%, Industrija 4%, Obrazovanje 2%, Infrastruktura 1% (doprinos KF 95% ide preko kase Spoljni kao obavezno).

Premijer na ekonomskom profilu + labavom trzistu (~43% nezaposlenosti) gura industriju ka Zaposljavacu, ali obavezni doprinos + mali udio Industrije ostavljaju kasu ispod troska cuvanja nivoa — fabrike padaju dok se "zaposljavanje" ne moze ni finansirati.

## Predlog resenja

- Obavezno cuvanje nivoa (`keep_level`) u zelji industrije ne smije biti ispod zbira cuvanja; udio Industrije bar pokriva odrzavanje prije diskrecione raspodjele.
- Za clanice sa visokim doprinosom: civilne kase (industrija/obrazovanje/infra) dijele diskrecioni ostatak srazmjerno zeljama, a ne da Spoljni zadrzi visak iznad stvarnog doprinosa.
