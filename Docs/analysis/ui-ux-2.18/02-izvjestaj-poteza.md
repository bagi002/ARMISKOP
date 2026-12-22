# Provjera prije kraja poteza i izvještaj poslije njega

Tiketi: [#901](https://github.com/bagi002/ARMISKOP/issues/901), [#880](https://github.com/bagi002/ARMISKOP/issues/880), [#878](https://github.com/bagi002/ARMISKOP/issues/878)

## Sadašnji tok

1. „Završi potez“ odmah pokreće obradu.
2. `TurnTransition` pokaže do pet promjena na 2,6 sekundi.
3. Hronika se sama otvori i odmah zatvori taj sažetak.
4. Depeše čekaju ispod Hronike, a Središte ispod obje pokazuje iste vijesti.

## Predloženi tok

1. „Završi potez“. Ako nešto propada, otvori se mala provjera. Ako ne, obrada kreće odmah.
2. Obrada poteza.
3. Izvještaj poteza ostaje otvoren dok ga igrač ne zatvori.
4. Odatle igrač ide na zahtjeve, Hroniku ili Središte.

## Provjera

```text
Ovaj potez ističe:
  Ponuda M163 VADS, 462.656 EUR          [Riješi]
  Predlog trgovine, Rumunija             [Riješi]
            [Ipak završi potez]   [Nazad]
```

Fokus je na prvom „Riješi“, da drugi pritisak na Enter ne završi potez slučajno. U Mrežnoj igri dugme glasi „Ipak sam spreman“.

## Izvještaj

```text
FNR Jugoslavija · potez 28 · januar 1952

KASA  2.603.483 EUR                 PROPALO
▲ 799.228 od prošlog poteza           Ponuda za M163 VADS
Najavljeno je bilo +2.415.809
                                    TRAŽI ODGOVOR
Šta je uloženo                        6 republika traži manji doprinos
  Fabrike            729.553
  Univerziteti       478.400        KOD NAS
  Infrastruktura     403.128          Novi univerzitet u Mariboru

                                    IZ SVIJETA
                                      Pakt Makedonije i Grčke
[Riješi zahtjeve]  [Otvori hroniku]  [Na Središte]
```

## Podaci

| Dio | Izvor |
| --- | --- |
| Stara i nova kasa, teritorija, snaga | `buildTurnChanges` u `frontend/src/utils/turnTransitionUi.js` |
| Na šta je novac otišao | Knjiga države za zatvoreni potez |
| Najavljeni saldo | sačuvati u trenutku završetka poteza; tačan je tek poslije [#878](https://github.com/bagi002/ARMISKOP/issues/878) |
| Šta je propalo | odluke sa stanjem `expired` i istekli pregovori tog poteza |
| Šta traži odgovor | isti spisak kao „Za ovaj potez“ |
| Kod nas i Iz svijeta | priče izdanja Hronike, prvo one sa oznakom moje države |

Zbir navedenih stavki mora dati stvarnu promjenu kase. Ako ostane razlika, prikazuje se red „Ostalo“ sa iznosom.

## Posebni slučajevi

- **Više država:** zbir je na vrhu, a država se bira karticom.
- **Mrežna igra:** izvještaj se otvara svakom igraču kad novi potez stigne, i poslije osvježavanja stranice samo jednom.
- **Hronika nije gotova:** novac i odluke se prikazuju, a vijesti kažu da izdanje još nije stiglo.
- **Veliki trenutak:** objava rata ili mir idu prije izvještaja, najviše jedan po potezu.
