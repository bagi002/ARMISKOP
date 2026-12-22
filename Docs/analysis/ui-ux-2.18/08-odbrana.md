# Odbrana na jednom ekranu

Tiket: [#888](https://github.com/bagi002/ARMISKOP/issues/888)

## Sadašnje stanje

Kartice su Pregled, Mandat, Potrošnja, Budžeti vojski, Izvan države (kad postoji), Izvještaj i Istorija. Pregled popunjava 6% ekrana, Potrošnja 8%, Istorija 4%.

## Predlog

| Kartica | Sadržaj |
| --- | --- |
| Pregled | kasa i troškovi, manjak opreme, ministar, mandat, posljednjih pet odluka |
| Mandat | uređivanje smjernica, kao sada |
| Budžeti vojski | raspodjela po vojskama, kao sada |
| Izvan države | samo kad postoji, kao sada |

```text
Ministarstvo odbrane   [Pregled] [Mandat] [Budžeti vojski]
KASA VOJSKA  876.765 EUR          MINISTAR
stiže 483.754 · troši 166.737       Mjesto je upražnjeno   [Imenuj]
[održavanje | rate | plate]
                                  MANDAT
MANJAK U JNA                        Nijedna smjernica      [Uredi]
  PVO          stvarno fali 32
  Helikopteri  stvarno fali  4    POSLJEDNJE ODLUKE
  Avioni       pokriveno            Još nema odluka   [Istorija]
[Naruči 32 PVO]
```

## Gdje šta prelazi

| Danas | Novo mjesto |
| --- | --- |
| Potrošnja | traka troškova; klik na dio otvara detalj desno |
| Izvještaj | klik na odluku ili smjernicu otvara njen izvještaj |
| Istorija | „Istorija“ uz posljednje odluke otvara cijeli spisak |
| Nosilac u traci modula | odjeljak Ministar, sa radnjom |

## Adrese

`defenseView=spending`, `report` i `history` otvaraju Pregled sa odgovarajućim otvorenim detaljem. `directive` i `candidate` rade kao i sada.

## Stanja

- **Vršilac dužnosti:** piše ime funkcije i šta se dobija imenovanjem.
- **Nema kandidata:** „Imenuj“ je zaključano sa pravim razlogom ([#869](https://github.com/bagi002/ARMISKOP/issues/869)).
- **Samo pregled:** sve se vidi, a dugmad ne postoje.
- **Više vojski:** manjak je zbir, a red se otvara po vojsci.
