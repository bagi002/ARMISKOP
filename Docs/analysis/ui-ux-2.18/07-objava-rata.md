# Objavi rat

Tiketi: [#886](https://github.com/bagi002/ARMISKOP/issues/886), [#893](https://github.com/bagi002/ARMISKOP/issues/893), [#890](https://github.com/bagi002/ARMISKOP/issues/890)

## Tok

1. Igrač bira protivnika: sa mape, iz Odnosa ili iz Ratova.
2. Vidi procjenu i posljedice.
3. Potvrđuje na odvojenom koraku. Naziv rata je predložen i može se promijeniti.

## Ekran

```text
Objavi rat · Italija                               odnos −42
                 MI                 ITALIJA
Vojna snaga      18.386    ████▌    21.900
Vojnici          ...                ...
Avijacija        ...                nije poznato
Saveznici        Grčka              Austrija, Mađarska

POSLJEDICE
  Odnos sa Italijom                             −60
  Krši se: pakt o nenapadanju (važi do 03/1953)
  Austrija i Mađarska mogu ući u rat na strani Italije
  UN može raspravljati o sankcijama

Naziv rata  [Jugoslovensko-italijanski rat]
                       [Odustani]   [Objavi rat]
```

Brojevi na skici su primjer, osim −60, što je `warDeclared` u `shared/diplomacy/relationPolicy.js`.

## Podaci

| Red | Izvor |
| --- | --- |
| Naša snaga | isti račun kao dosije vojske |
| Snaga protivnika | samo ono što igrač smije da vidi, inače „nije poznato“ |
| Saveznici | važeći sporazumi |
| Prekršeni sporazumi | ugovori između nas i protivnika |
| Povod za rat | postojeći spisak povoda (`CasusBelliList`) |
| Reakcija UN-a | samo ako postoji pravilo ili otvorena rezolucija; ne izmišljati vjerovatnoću |

## Pravila

- Server ima pregled bez izvršenja, koji koristi iste provjere kao stvarna objava. Prikaz ne računa posljedice sam.
- Ako se stanje promijeni između pregleda i potvrde, server vraća novi pregled umjesto da izvrši staro.
- „Mogu ući u rat“ se piše dok ishod zavisi od odluke saveznika.
- Republika koja nema pravo na rat vidi zaključanu radnju i razlog.
- GM zadržava sadašnji obrazac sa dvije strane.
