# Brza pretraga na Ctrl+K

Tiket: [#891](https://github.com/bagi002/ARMISKOP/issues/891)

```text
┌────────────────────────────────────────────┐
│ ⌕ paracin                                  │
├────────────────────────────────────────────┤
│ GRADOVI                                    │
│  Paraćin · NR Srbija                       │
│ FABRIKE                                    │
│  Fabrika tekstila, Paraćin · nivo 14       │
│ RADNJE                                     │
│  Prikaži Paraćin na mapi                   │
└────────────────────────────────────────────┘
```

## Šta se traži

| Grupa | Odredište |
| --- | --- |
| Države | svoja: Pregled; tuđa: diplomatski pregled |
| Gradovi | dosije grada ili registar Gradovi |
| Vojske i jedinice | samo one koje igrač smije da otvori |
| Fabrike | grad, kartica Fabrike, izabrana fabrika |
| Ekrani | spisak iz `simulationNavigation.js` |
| Radnje | „Naruči naoružanje“, „Završi potez“, „Podešavanja“ |

Radnja samo otvara odgovarajući ekran. Pretraga ništa ne troši i ne završava potez bez uobičajenog koraka.

## Redoslijed

1. Naziv počinje upisanim tekstom.
2. Riječ u nazivu počinje upisanim tekstom.
3. Naziv sadrži upisani tekst.

Unutar toga prvo ide moje, pa susjedi, pa ostalo. Najviše pet rezultata po grupi.

## Poređenje teksta

Velika i mala slova su ista, a č i ć se porede kao c, š kao s, ž kao z, đ kao d i kao dj. Tako „djakovo“ i „dakovo“ nalaze Đakovo.

## Tehnički plan

1. Izdvojiti poređenje iz pretrage mape ako odgovara, da ne postoje dvije verzije.
2. Koristiti podatke koje je igra već učitala. Fabrike i vojske dovući pri prvom otvaranju pretrage.
3. Podatke osvježiti poslije poteza.
4. `Ctrl+K` i `Cmd+K` spriječiti da otvore polje pregledača.
5. Dok je otvoren drugi dijalog ili traje obrada poteza, pretraga se ne otvara.

Prozor koristi obrazac `combobox` i `listbox`, a čitač ekrana izgovara broj rezultata.
