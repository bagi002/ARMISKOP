# Audit bitke 12: Bitka za Kasarne

Datum audita: 15. avgust 2026.  
Izvor: read-only pregled `backend/data/armiskop.sqlite` za simulaciju 9, rat 17 i bitku 12, uz rekonstrukciju po trenutno vazecem kodu borbenog algoritma.

> **Status nakon audita (16. avgust 2026):** kontrolisana migracija je ponistila
> ovde opisani krug i vratila bitku u aktivno stanje pre prvog kruga. Hrvatskih
> 669 unistenih sredstava je vraceno, prenos 12.877 km2 je ponisten, front je 0,
> a HELTH svog zivog army i market naoruzanja udvostrucen. Brojke u nastavku su
> istorijski audit ponistenog obracuna, a ne trenutno stanje aktivne bitke.

## Zakljucak

Hrvatska nije izgubila bas svo drzavno naoruzanje. Izgubila je svih **669 sredstava angazovanih u ovoj bitci**, zbog cega je bitka automatski zavrsena razlogom `defender_forces_destroyed`. U drzavi je izvan bitke ostalo jos **20 sredstava**. Rat je zato i dalje aktivan.

Odbrana nije nanela nijedan gubitak zato sto su joj oba borbena fonda, AIR i GROUND, nakon oduzimanja protivnicke odbrane pala ispod nule i algoritam ih je ogranicenjem `max(0, rezultat)` postavio na nulu. Napadac je istovremeno dobio 1.074,30032531 AIR i 7.484,66235145 GROUND poena. To je bilo dovoljno da potrosi svih 7.697,17241036 HELTH poena angazovane hrvatske opreme i da mu nakon kopnene faze ostane jos 861,79025583 neiskoriscenih poena.

## Kontekst bitke

| Polje | Vrednost |
|---|---:|
| Simulacija | 9 - Jugoistocna evropa |
| Rat | 17 - RAT u HRVATSKOJ |
| Bitka | 12 - Bitka za Kasarne |
| Pocetak | oktobar 1977. |
| Jedini krug i zavrsetak | januar 1978. |
| Napadac | SFRJ, strana B |
| Teritorijalni nosilac napadaca | Srbija |
| Odbrana | Hrvatska, strana A |
| Ciljana teritorija | 51.506 km2 |
| Zaledje napadaca | 60.000 km2 |
| Front pre kruga | 0 km2 |
| Front posle kruga | +12.877 km2 |
| Ishod | `attacker_gain` |
| Razlog zavrsetka | `defender_forces_destroyed` |
| Trajno preneto | 12.877 km2 iz Hrvatske u Srbiju |

Konfederacija SFRJ je politicki napadac, a Srbija je konkretna clanica koja nosi teritoriju. To je u skladu sa pravilom da konfederacija moze ucestvovati u bitci, ali teritorijalna rezervacija i konacni prenos moraju imati konkretnu clanicu kao nosioca.

## Vazeci algoritam

Audit prati implementaciju u:

- [`combatPointsPolicy.js`](../../backend/src/combat/combatPointsPolicy.js) - AIR i GROUND fondovi;
- [`battleRoundResolver.js`](../../backend/src/combat/battleRoundResolver.js) - isti pocetni snapshot za obe strane, redosled AIR pa GROUND i pomeraj fronta;
- [`casualtyAllocator.js`](../../backend/src/combat/casualtyAllocator.js) i [`casualtySelection.js`](../../backend/src/combat/casualtySelection.js) - diskretni gubici po punom HELTH-u jednog primerka, proporcionalnost jedinica i prednost losijeg kvaliteta;
- [`territoryPolicy.js`](../../backend/src/combat/territoryPolicy.js) - relativna nadmoc, prag od 5% i ogranicenje pomeraja na 25% cilja.

Bitne posledice tih pravila:

1. Obe strane dobijaju fondove iz istog pocetnog snapshot-a; gubici u AIR fazi ne menjaju vec izracunati GROUND fond tog kruga.
2. AIR prvo gadja avione, zatim helikoptere, PVO i tek onda zajednicki kopneni skup.
3. GROUND moze gadjati artiljeriju, oklopna vozila, tenkove i helikoptere.
4. Jedan primerak se unistava samo ako je preostali fond dovoljan za njegov puni HELTH. Nema delimicnog ostecenja ni prenosa ostatka u sledeci krug.
5. Ucesce jedinica u gubicima se rasporedjuje proporcionalno pocetnoj kolicini, a unutar jedinice prvo se bira losiji kvalitet. Algoritam je deterministicki; u ovom obracunu nema slucajnog broja.

## Pocetni zbir snaga po kategorijama

`Poeni` su `(ATK + DEF + HELTH) / 3` pomnozeno kolicinom. Brojke ispod su sacuvani snapshot koriscen za krug.

### Napadac

| Kategorija | Kolicina | ATK | DEF | HELTH | Poeni |
|---|---:|---:|---:|---:|---:|
| Oklopna vozila | 296 | 2.318,23651197 | 2.899,75235423 | 3.674,45457286 | 2.964,14781249 |
| Artiljerija | 182 | 4.958,31396850 | 1.440,21850439 | 4.239,30181616 | 3.545,94476297 |
| Tenkovi | 212 | 4.129,30566406 | 4.588,11740464 | 6.882,17610635 | 5.199,86639142 |
| PVO | 48 | 548,86272800 | 800,00937256 | 638,36283772 | 662,41164624 |
| Helikopteri | 0 | 0 | 0 | 0 | 0 |
| Avioni | 55 | 579,17340415 | 250,97514145 | 815,66921040 | 548,60591885 |
| **Ukupno** | **793** | **12.533,89227668** | **9.979,07277727** | **16.249,96454349** | **12.920,97653197** |

### Odbrana - Hrvatska

| Kategorija | Kolicina | ATK | DEF | HELTH | Poeni |
|---|---:|---:|---:|---:|---:|
| Oklopna vozila | 176 | 475,72722914 | 604,99987540 | 773,91987308 | 618,21565970 |
| Artiljerija | 381 | 4.393,10739236 | 1.234,12254645 | 3.683,39089370 | 3.103,54027785 |
| Tenkovi | 81 | 1.741,02062380 | 1.973,01437803 | 2.932,84612583 | 2.215,62704248 |
| PVO | 21 | 39,14407058 | 53,73580684 | 40,11287625 | 44,33091795 |
| Helikopteri | 10 | 195,15461930 | 109,05699320 | 266,90264150 | 190,37141800 |
| Avioni | 0 | 0 | 0 | 0 | 0 |
| **Ukupno** | **669** | **6.844,15393518** | **3.974,92959992** | **7.697,17241036** | **6.172,08531598** |

## Racunanje borbenih fondova

### AIR fond napadaca

Hrvatska je na pocetku imala 10 helikoptera, pa PVO ATK napadaca ulazi u vazdusni fond:

```text
AIR napadaca
= ATK aviona napadaca + ATK PVO napadaca
  - DEF PVO odbrane - DEF aviona odbrane
= 579,17340415 + 548,86272800 - 53,73580684 - 0
= 1.074,30032531
```

### AIR fond odbrane

Napadac je imao 55 aviona, pa hrvatski PVO ATK ulazi u fond:

```text
sirovi AIR odbrane
= 0 + 39,14407058 - 800,00937256 - 250,97514145
= -1.011,84044343

AIR odbrane = max(0, -1.011,84044343) = 0
```

### GROUND fond napadaca

```text
kopneni ATK napadaca
= 4.958,31396850 + 2.318,23651197 + 4.129,30566406 + 0
= 11.405,85614453

kopneni DEF odbrane
= 1.234,12254645 + 604,99987540 + 1.973,01437803 + 109,05699320
= 3.921,19379308

GROUND napadaca
= max(0, 11.405,85614453 - 3.921,19379308)
= 7.484,66235145
```

### GROUND fond odbrane

```text
kopneni ATK odbrane
= 4.393,10739236 + 475,72722914 + 1.741,02062380 + 195,15461930
= 6.805,00986460

kopneni DEF napadaca
= 1.440,21850439 + 2.899,75235423 + 4.588,11740464 + 0
= 8.928,08826326

sirovi GROUND odbrane
= 6.805,00986460 - 8.928,08826326
= -2.123,07839866

GROUND odbrane = max(0, -2.123,07839866) = 0
```

Zato napadac nije izgubio nijedan od svojih 793 angazovana sredstva: oba hrvatska fonda su tacno nula.

## Raspodela hrvatskih gubitaka

### AIR faza

| Kategorija | Unisteno | Potroseni HELTH | Unisteni poeni |
|---|---:|---:|---:|
| Helikopteri | 10 | 266,90264150 | 190,37141800 |
| PVO | 21 | 40,11287625 | 44,33091795 |
| Artiljerija | 102 | 1,23111066 | 1,01669574 |
| Oklopna vozila | 91 | 421,53942143 | 337,45774641 |
| Tenkovi | 13 | 344,51426490 | 260,29966677 |
| **Ukupno** | **237** | **1.074,30031474** | **833,47644487** |

Od pocetnih 1.074,30032531 AIR poena iskorisceno je 1.074,30031474. Isteklo je samo **0,00001057**, jer taj ostatak nije mogao platiti puni HELTH sledeceg primerka.

### GROUND faza

| Kategorija | Unisteno | Potroseni HELTH | Unisteni poeni |
|---|---:|---:|---:|
| Oklopna vozila | 85 | 352,38045165 | 280,75791329 |
| Artiljerija | 279 | 3.682,15978304 | 3.102,52358211 |
| Tenkovi | 68 | 2.588,33186093 | 1.955,32737571 |
| **Ukupno** | **432** | **6.622,87209562** | **5.338,60887111** |

Nakon AIR faze ostalo je tacno 6.622,87209562 HELTH hrvatske opreme. GROUND fond je bio 7.484,66235145, pa je nakon njenog potpunog unistenja ostalo **861,79025583** neiskoriscenih poena.

Kontrolni zbir:

```text
1.074,30031474 AIR potroseno
+ 6.622,87209562 GROUND potroseno
= 7.697,17241036 HELTH
= ukupan pocetni HELTH svih 669 hrvatskih sredstava
```

Ukupno je izgubljeno 833,47644487 + 5.338,60887111 = **6.172,08531598 poena**, sto je jednako ukupnoj pocetnoj vrednosti angazovane odbrane.

## Zasto je broj unistenih sredstava tako velik

Presudna je kombinacija tri stvari:

- odbrana nije dobila ni AIR ni GROUND fond, pa nije mogla smanjiti napadacku snagu u istom krugu;
- napadacki GROUND fond je sam bio skoro jednak ukupnom HELTH-u cele hrvatske odbrane, a AIR faza je prethodno vec uklonila 1.074,30031474 HELTH;
- deo hrvatske opreme bio je veoma degradiran i imao je skoro nulti HELTH po primerku, na primer `PLAMEN G` 0,00032222, `NORA B52` 0,00103731 i `BTR-65P` 0,00301918. Mali deo fonda zato je mogao unistiti mnogo primeraka takve opreme.

Degradacija objasnjava zasto 102 artiljerijska sredstva u AIR fazi kostaju samo 1,23111066 HELTH, ali ona nije jedini ni glavni uzrok potpunog poraza. I bez tog efekta, napadacu je posle AIR faze ostao veoma veliki GROUND fond.

## Pomeraj fronta i teritorija

Relativna kopnena nadmoc:

```text
R = (GROUND napadaca - GROUND odbrane)
    / max(GROUND napadaca, GROUND odbrane, 1)
  = (7.484,66235145 - 0) / 7.484,66235145
  = 1
```

Algoritam ogranicava pomeraj jednog kruga na `min(25%, |R|)`, pa je faktor 0,25:

```text
pomeraj = max(1, round(51.506 * 0,25))
         = round(12.876,5)
         = 12.877 km2
```

Napadac je posle svojih nultih gubitaka zadrzao kopnene jedinice, pa je mogao zauzeti teritoriju. Bitka se ipak nije zavrsila zato sto je dostignut rucni napadacki prag od 50%:

```text
50% cilja = ceil(51.506 * 0,5) = 25.753 km2
stvarni front = 12.877 km2
```

Zavrsila se ranije automatski, jer odbrana vise nije imala nijedan angazovani primerak. Pri poravnanju je +12.877 km2 trajno preneto sa Hrvatske na Srbiju.

## Angazovani stackovi napadaca

Brojke ATK/DEF/HELTH i kvalitet su po jednom primerku. Svi navedeni primerci su preziveli.

| Vojska | Jedinica | Oruzje | Kategorija | Kol. | ATK/kom | DEF/kom | HELTH/kom | Kvalitet/kom |
|---|---|---|---|---:|---:|---:|---:|---:|
| JNA | 101. LOvacki puk | MiG-21 M | aircraft | 55 | 10,53042553 | 4,56318439 | 14,83034928 | 9,97465307 |
| JNA | 12. TENKOVSKA Divizija "Knin" | BRDM-2 ET | armored_vehicles | 33 | 11,25197595 | 14,06496995 | 17,81562860 | 14,37752483 |
| JNA | 12. TENKOVSKA Divizija "Knin" | BRDM-2 H | armored_vehicles | 20 | 7,82544103 | 9,78180126 | 12,39028161 | 9,99917463 |
| JNA | 12. TENKOVSKA Divizija "Knin" | BRDM-2 H | armored_vehicles | 20 | 10,41357710 | 13,01697139 | 16,48816376 | 13,30623742 |
| JNA | 12. TENKOVSKA Divizija "Knin" | M109A1 | artillery | 9 | 28,77123576 | 8,14280256 | 24,97126122 | 20,62843318 |
| JNA | 12. TENKOVSKA Divizija "Knin" | M109A1 | artillery | 19 | 32,76148416 | 9,27211816 | 28,43449568 | 23,48936600 |
| JNA | 12. TENKOVSKA Divizija "Knin" | 2K12 KUB-M | pvo | 12 | 20,52842359 | 30,10835459 | 24,17792111 | 24,93823310 |
| JNA | 12. TENKOVSKA Divizija "Knin" | S-76 Dvina | pvo | 10 | 0,91522880 | 1,32199716 | 1,05759774 | 1,09827457 |
| JNA | 12. TENKOVSKA Divizija "Knin" | T-55 K | tanks | 20 | 14,35269926 | 15,94744361 | 23,92116542 | 18,07376943 |
| JNA | 12. TENKOVSKA Divizija "Knin" | T-55 K | tanks | 70 | 22,32085170 | 24,80094633 | 37,20141948 | 28,10773917 |
| JNA | 13. Divizija "Vukovar" | BRDM-2 ET | armored_vehicles | 36 | 11,25197595 | 14,06496995 | 17,81562860 | 14,37752483 |
| JNA | 13. Divizija "Vukovar" | BRDM-2 ET | armored_vehicles | 25 | 3,84619296 | 4,80774119 | 6,08980552 | 4,91457989 |
| JNA | 13. Divizija "Vukovar" | BRDM-2 H | armored_vehicles | 20 | 10,41357710 | 13,01697139 | 16,48816376 | 13,30623742 |
| JNA | 13. Divizija "Vukovar" | BTR-50PU | armored_vehicles | 14 | 2,72575078 | 3,48290379 | 4,46720269 | 3,55861909 |
| JNA | 13. Divizija "Vukovar" | BTR-70PU | armored_vehicles | 33 | 0,81302088 | 1,03886001 | 1,33245088 | 1,06144392 |
| JNA | 13. Divizija "Vukovar" | M109A1 | artillery | 9 | 28,77123576 | 8,14280256 | 24,97126122 | 20,62843318 |
| JNA | 13. Divizija "Vukovar" | M109A1 | artillery | 20 | 32,76148416 | 9,27211816 | 28,43449568 | 23,48936600 |
| JNA | 13. Divizija "Vukovar" | M114A1 haubica 155 mm | artillery | 23 | 10,29407278 | 3,15840868 | 8,53940127 | 7,33062758 |
| JNA | 13. Divizija "Vukovar" | OGANJ S | artillery | 30 | 46,26762049 | 13,82710498 | 38,82225628 | 32,97232725 |
| JNA | 13. Divizija "Vukovar" | 2K12 KUB-M | pvo | 12 | 20,52842359 | 30,10835459 | 24,17792111 | 24,93823310 |
| JNA | 13. Divizija "Vukovar" | S-75M Volhov | pvo | 4 | 9,46899646 | 12,74222980 | 9,23519407 | 10,48214011 |
| JNA | 13. Divizija "Vukovar" | S-76 Dvina | pvo | 10 | 0,91522880 | 1,32199716 | 1,05759774 | 1,09827457 |
| JNA | 13. Divizija "Vukovar" | T-55 AB | tanks | 11 | 12,92990608 | 14,36656231 | 21,54984346 | 16,28210395 |
| JNA | 13. Divizija "Vukovar" | T-55A | tanks | 32 | 15,90065837 | 17,66739820 | 26,50109730 | 20,02305129 |
| JNA | 13. Divizija "Vukovar" | T-55A | tanks | 18 | 20,61698766 | 22,90776407 | 34,36164611 | 25,96213261 |
| MUP SAO KRAJINE | 1. Brigada | BRDM-2 H | armored_vehicles | 30 | 7,82544103 | 9,78180126 | 12,39028161 | 9,99917463 |
| MUP SAO KRAJINE | 1. Brigada | MORAVA 2 | artillery | 37 | 10,57539482 | 3,24472339 | 8,77277071 | 7,53096297 |
| MUP SAO KRAJINE | 1. Brigada | T-55A | tanks | 17 | 20,61698766 | 22,90776407 | 34,36164611 | 25,96213261 |
| MUP SAO KRAJINE | 2. Brigada | BRDM-2 | armored_vehicles | 3 | 4,52861170 | 5,66076462 | 7,17030186 | 5,78655939 |
| MUP SAO KRAJINE | 2. Brigada | BRDM-2 | armored_vehicles | 10 | 6,02637563 | 7,53296955 | 9,54176144 | 7,70036887 |
| MUP SAO KRAJINE | 2. Brigada | BRDM-2 | armored_vehicles | 50 | 9,87177838 | 12,33972298 | 15,63031577 | 12,61393904 |
| MUP SAO KRAJINE | 2. Brigada | BTR-50PU | armored_vehicles | 2 | 2,72575078 | 3,48290379 | 4,46720269 | 3,55861909 |
| MUP SAO KRAJINE | 2. Brigada | M109A1 | artillery | 35 | 32,76148416 | 9,27211816 | 28,43449568 | 23,48936600 |
| MUP SAO KRAJINE | 2. Brigada | T-55A | tanks | 44 | 20,61698766 | 22,90776407 | 34,36164611 | 25,96213261 |

Zbir po jedinicama: JNA/Knin 213, JNA/Vukovar 297, JNA/101. lovacki puk 55, MUP SAO Krajine/1. brigada 84 i MUP SAO Krajine/2. brigada 144. Ukupno: **793**, gubitak: **0**.

## Angazovani stackovi odbrane i faza gubitka

ATK/DEF/HELTH i kvalitet su po jednom primerku. Opseg redosleda je najmanji i najveci serijski broj unistenja za taj stack; razliciti stackovi se unutar opsega preplicu zbog proporcionalne raspodele.

| Vojska | Jedinica | Oruzje | Kat. | Kol. | ATK/kom | DEF/kom | HELTH/kom | Kval./kom | AIR gub. | GROUND gub. | Red AIR / GROUND |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| SUP SR HRVATSKE | SAJ "LUCKO" | BRDM-2 | armored_vehicles | 20 | 5,02445691 | 6,28057113 | 7,95539012 | 6,42013939 | 20 | 0 | 34-175 / - |
| SUP SR HRVATSKE | SAJ "LUCKO" | M109A1 | artillery | 47 | 31,10294748 | 8,80272099 | 26,99501102 | 22,30022650 | 0 | 47 | - / 241-545 |
| SUP SR HRVATSKE | SAJ "LUCKO" | M60A1 | tanks | 18 | 47,16980818 | 54,54009071 | 80,33607956 | 60,68199282 | 0 | 18 | - / 552-665 |
| SUP SR HRVATSKE | TO HR | BTR-65P | armored_vehicles | 28 | 0,00182981 | 0,00228726 | 0,00301918 | 0,00237875 | 28 | 0 | 185-212 / - |
| SUP SR HRVATSKE | TO HR | MILOS III | armored_vehicles | 22 | 0,09637325 | 0,12046656 | 0,15259098 | 0,12314360 | 0 | 22 | - / 244-297 |
| SUP SR HRVATSKE | TO HR | MILOS III | armored_vehicles | 6 | 0,13274096 | 0,16592620 | 0,21017318 | 0,16961345 | 0 | 6 | - / 300-314 |
| SUP SR HRVATSKE | TO HR | D-21 | artillery | 50 | 0,45825629 | 0,12579584 | 0,39535836 | 0,32647016 | 0 | 50 | - / 436-560 |
| SUP SR HRVATSKE | TO HR | D-22 G | artillery | 28 | 0,95737342 | 0,26280839 | 0,82596923 | 0,68205035 | 0 | 28 | - / 562-631 |
| SUP SR HRVATSKE | TO HR | NORA B52 | artillery | 28 | 0,00120617 | 0,00033773 | 0,00103731 | 0,00086040 | 28 | 0 | 137-184 / - |
| SUP SR HRVATSKE | TO HR | NORA B55 | artillery | 10 | 0,01211764 | 0,00339294 | 0,01042117 | 0,00864392 | 10 | 0 | 213-222 / - |
| SUP SR HRVATSKE | TO HR | NORA B55 | artillery | 48 | 0,35576132 | 0,09961316 | 0,30595474 | 0,25377641 | 0 | 48 | - / 315-434 |
| SUP SR HRVATSKE | TO HR | PLAMEN G | artillery | 49 | 0,00036825 | 0,00010741 | 0,00032222 | 0,00026596 | 49 | 0 | 32-135 / - |
| SUP SR HRVATSKE | TO HR | PLAMEN S | artillery | 17 | 0,08244308 | 0,02404589 | 0,07213770 | 0,05954222 | 15 | 2 | 223-237 / 238-242 |
| SUP SR HRVATSKE | TO HR | S-76 R | pvo | 8 | 0,19809915 | 0,28614323 | 0,22891458 | 0,23771899 | 8 | 0 | 11-30 / - |
| SUP SR HRVATSKE | TO HR | T-55 | tanks | 15 | 0,72161617 | 0,81656566 | 1,21535354 | 0,91784512 | 0 | 15 | - / 634-669 |
| ZNG | 1. BOJNA "KUNE" | M109A1 | artillery | 9 | 28,77123576 | 8,14280256 | 24,97126122 | 20,62843318 | 0 | 9 | - / 329-402 |
| ZNG | 1. BOJNA "KUNE" | OGANJ S | artillery | 29 | 46,26762049 | 13,82710498 | 38,82225628 | 32,97232725 | 0 | 29 | - / 410-662 |
| ZNG | 1. BOJNA "KUNE" | Mi-8 MT | helicopters | 10 | 19,51546193 | 10,90569932 | 26,69026415 | 19,03714180 | 10 | 0 | 1-10 / - |
| ZNG | 1. BOJNA "KUNE" | S-75M Volhov | pvo | 3 | 9,46899646 | 12,74222980 | 9,23519407 | 10,48214011 | 3 | 0 | 28-31 / - |
| ZNG | 1. BOJNA "KUNE" | S-76 Dvina | pvo | 10 | 0,91522880 | 1,32199716 | 1,05759774 | 1,09827457 | 10 | 0 | 12-26 / - |
| ZNG | 1. BOJNA "KUNE" | T-55A | tanks | 23 | 15,90065837 | 17,66739820 | 26,50109730 | 20,02305129 | 13 | 10 | 35-159 / 240-321 |
| ZNG | 2. BOJNA "PAUCI" | BTR-50PU | armored_vehicles | 100 | 3,72270199 | 4,75678588 | 6,10109493 | 4,86019427 | 43 | 57 | 33-173 / 239-403 |
| ZNG | 2. BOJNA "PAUCI" | BM-21 Grad | artillery | 66 | 19,12418796 | 4,95812280 | 15,22852004 | 13,10361027 | 0 | 66 | - / 406-595 |
| ZNG | 2. BOJNA "PAUCI" | T-55A | tanks | 25 | 20,61698766 | 22,90776407 | 34,36164611 | 25,96213261 | 0 | 25 | - / 599-668 |

Zbir po jedinicama: ZNG/KUNE 84, SUP/TO HR 309, SUP/SAJ LUCKO 85 i ZNG/PAUCI 191. Sve cetiri jedinice zavrsile su sa nulom; ukupno je unisteno **669 od 669** angazovanih sredstava.

## Sta je Hrvatskoj ostalo izvan bitke

Trenutni drzavni snapshot ima jos 20 sredstava koja nisu bila angazovana u bitci 12:

| Vojska | Jedinica | Oruzje | Kategorija | Kolicina | ATK/kom | DEF/kom | HELTH/kom |
|---|---|---|---|---:|---:|---:|---:|
| SUP SR HRVATSKE | 101. PHJ "ZAGREB" | AB-205 A | helicopters | 5 | 1,14024924 | 0,61143800 | 1,47075627 |
| SUP SR HRVATSKE | mup hrvatske | BTR-50PU | armored_vehicles | 10 | 0,43459176 | 0,55531168 | 0,71224760 |
| SUP SR HRVATSKE | mup hrvatske | MILOS II | armored_vehicles | 5 | 0,10217560 | 0,12771950 | 0,16177804 |
| **Ukupno** |  |  |  | **20** |  |  |  |

Po kolicini se stanje neposredno pre bitke moze rekonstruisati kao **669 angazovanih + 20 neangazovanih = 689 hrvatskih sredstava**. Posle bitke ostalo je 20, odnosno oko 2,90% tog broja. ZNG je zaista ostao bez naoruzanja, ali Hrvatska kao drzava nije.

## Teritorijalno stanje posle poravnanja

| Drzava | Trenutna teritorija |
|---|---:|
| SFRJ kao konfederacija | 0 km2 |
| Srbija, teritorijalni nosilac SFRJ | 101.223 km2 |
| Hrvatska | 43.694 km2 |
| SAO KRAJINA | 0 km2 |

Za ovu bitku je evidentiran prenos 12.877 km2. Bez tog prenosa, rekonstruisana neposredna stanja nosilaca bila bi Srbija 88.346 km2 i Hrvatska 56.571 km2.

## Zavrsna provera konzistentnosti

- Pocetne kolicine: 793 napadac prema 669 odbrana.
- Gubici: 0 napadac prema 669 odbrana.
- Hrvatski HELTH: 7.697,17241036; potroseno protiv Hrvatske: tacno 7.697,17241036.
- Hrvatski poeni: 6.172,08531598; unisteni poeni: tacno 6.172,08531598.
- Front: 0 + 12.877 = 12.877 km2.
- Prenos teritorije: 12.877 km2, sa Hrvatske na Srbiju kao nosioca konfederacije SFRJ.
- Preostalo hrvatsko drzavno naoruzanje van bitke: 20.

Sacuvani podaci su konzistentni sa vazecim algoritmom. Nema znaka greske u samom izvrsenju ovog kruga. Ako je namera igre da ovakav odnos snaga ne moze obrisati celu angazovanu odbranu u jednom krugu, potrebna je promena balansa - na primer ogranicenje procenta HELTH-a koji jedan fond moze unistiti po krugu - a ne ispravka ove konkretne evidencije.
