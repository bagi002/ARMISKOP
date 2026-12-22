# Ekonomija: manje kartica i vidljivo kretanje kase

Tiketi: [#914](https://github.com/bagi002/ARMISKOP/issues/914), [#889](https://github.com/bagi002/ARMISKOP/issues/889), [#878](https://github.com/bagi002/ARMISKOP/issues/878)

## Kartice

| Danas | Novo |
| --- | --- |
| Obračun, Raspodjela | **Novac** |
| Dugovi i krediti, Obaveze | **Obaveze** |
| Knjiga | Knjiga |
| Konfederacija | Konfederacija |

## Novac

```text
Kasa 1.804.255  + priliv  − plaćanja  = poslije obračuna
OBRAČUN PO KASAMA                 RASPODJELA
Vojska          priliv  troši      važi  nacrt
Obrazovanje     ...     ...        ...   [  ]
Industrija      ...     ...        ...   [  ]
...                               zbir 100%   [Sačuvaj]
KASA KROZ 12 POTEZA
   ╱╲__╱‾‾╲__╱ ·····o  procjena
ŠTA MOŽEŠ PROMIJENITI
  Kasi Vojska ostaje 317.017 po potezu          [Rasporedi]
```

Redovi obračuna i raspodjele su isti redovi, pa se učinak novog procenta vidi odmah pored njega.

## Obaveze

Jedan spisak po roku: rata kredita, rata ugovora, održavanje i takse. Filter bira vrstu. Uzimanje i vraćanje kredita ostaju iznad spiska.

## Grafikon

- Izvor je istorija koju već koristi Statistika; ne pravi se novi zapis.
- Puna linija su stvarne vrijednosti, a isprekidana je procjena sljedećeg poteza.
- Procjena mora biti ista kao u gornjoj traci. Zato [#878](https://github.com/bagi002/ARMISKOP/issues/878) ide prije ovog tiketa.
- Kad ima manje od tri poteza, umjesto linije stoje vrijednosti.

## Stare adrese

| `?view=` | Otvara |
| --- | --- |
| `flow`, `overview`, `budgets` | Novac |
| `debts`, `loans`, `obligations`, `upkeep`, `un` | Obaveze, sa filterom |
| `ledger`, `income`, `expense` | Knjiga |
| `confederation`, `contributions` | Konfederacija |

Pravilo je u `LEGACY_ECONOMY_VIEWS` (`frontend/src/utils/stateEconomyViewUi.js`) i ima test.
