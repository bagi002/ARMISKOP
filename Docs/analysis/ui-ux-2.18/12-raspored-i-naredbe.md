# Raspored vojske i naredbe na mapi

Tiketi: [#892](https://github.com/bagi002/ARMISKOP/issues/892), [#932](https://github.com/bagi002/ARMISKOP/issues/932), [#910](https://github.com/bagi002/ARMISKOP/issues/910), [#863](https://github.com/bagi002/ARMISKOP/issues/863), [#858](https://github.com/bagi002/ARMISKOP/issues/858)

Ovi tiketi rješavaju čitljivost i naredbe. Širi posao, lakše preuređenje brigada, divizija i armija, ostaje na [#863](https://github.com/bagi002/ARMISKOP/issues/863).

## Kartica jedinice

```text
[simbol] 1. pješadijska brigada
████████░░  popuna 82%
1.240 poena             ! istrošena oprema
```

| Podatak | Kartica | Panel izabrane jedinice |
| --- | --- | --- |
| Simbol, ime, popuna, poeni | da | da |
| U bici, slaba popuna, istrošeno | jedna, najvažnija oznaka | sve |
| Ukupno i direktno naoružanje | „Detaljno“ | da |
| Ljudi, lokacija, elitnost | „Detaljno“ | da |
| Kategorije i narudžbe | „Detaljno“ | da |

Rub kartice: crven u bici, žut kad je popuna ispod 70%, bez boje kad je u redu. Uz boju uvijek stoji riječ.

## Nazivi

| Danas | Novo |
| --- | --- |
| Holding | Grupa |
| Default | Glavna rezerva |
| Direktno | Bez podređenih |
| HOLDING GRUPE | Grupe |

Prije zamjene „Default“ provjeriti da li uz glavnu postoji i druga rezerva, da dva pojma ne dobiju isto ime.

## Naredbe na mapi

```text
[ Kreni ]  [ Napadni ]  [ Garnizon ]
Povlačenje · Patrola · Baza · Otkaži naređenje
```

- Prvi red ima dugmad visine 42 px, sa simbolom.
- Avijacija u prvom redu ima svoje glavne naredbe: rebaziranje i uključivanje u bitku.
- Zaključana naredba kaže razlog, npr. „Rezervni sastav ide samo u svoj grad“ (`RESERVE_ORDER_HINT`).
- Uz cilj piše „2 poteza · naša snaga 1,4 prema 1“. Nepoznata snaga piše „nije poznato“.
- Putanja i trajanje dolaze iz zajedničkih pravila u `shared/movement`, da se slažu sa obračunom.
