# Početak igre

Tiketi: [#884](https://github.com/bagi002/ARMISKOP/issues/884), [#936](https://github.com/bagi002/ARMISKOP/issues/936), [#922](https://github.com/bagi002/ARMISKOP/issues/922)

## Tok

| Korak | Odluka igrača |
| --- | --- |
| 1. Način igre | Samostalna ili Mrežna |
| 2. Scenarij | samo oni koji rade, ostali su sklopljeni |
| 3. Država | izbor na mapi scenarija |
| 4. Uvod | pregled i „Započni partiju“ |

Dodatna podešavanja postoje, ali su sklopljena. Korak sa jednim mogućim izborom se preskače.

## Izbor države

```text
┌───────────── mapa scenarija ─────────────┐  FNR JUGOSLAVIJA
│                                          │  Težina: srednja
│        klik na državu je bira            │   dva jača susjeda
│                                          │   dobra početna kasa
└──────────────────────────────────────────┘  Stanovništvo, kasa, vojska
                                              Susjedi: 7
                                              [Vodi ovu državu]
```

### Težina

Računa se iz podataka scenarija, sa napisanim razlogom:

- odnos vojne snage prema najjačem susjedu,
- broj susjeda sa lošim odnosom,
- kasa u odnosu na troškove po potezu,
- da li je država konfederacija sa nezadovoljnim republikama.

Kad podaci ne postoje, npr. na korisničkoj mapi, težina se ne prikazuje.

## Scenariji

1. Spremni za igru.
2. Moje mape koje traže dopunu, sa razlogom.
3. „Uskoro (6)“, sklopljeno.

## Biblioteka partija

```text
Jugoslavija 1945                      igrano juče
FNR Jugoslavija · potez 28 · januar 1952
Kasa 2.603.483 EUR                    [Nastavi]
```

Sadašnja karta se traži tek za izabranu partiju, sa odlaganjem koje već postoji (`PREVIEW_DELAY_MS`). Do tada stoji početna karta sa natpisom „Početna karta“.

„Igrač Igrač 1“ nastaje jer `resolveEntryRole` dodaje riječ „Igrač“ ispred imena koje već glasi „Igrač 1“. U Samostalnoj igri umjesto toga treba pisati ime države.
