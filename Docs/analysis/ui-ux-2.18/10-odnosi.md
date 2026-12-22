# Odnosi: skala, dosije i manje kartica

Tiketi: [#915](https://github.com/bagi002/ARMISKOP/issues/915), [#883](https://github.com/bagi002/ARMISKOP/issues/883), [#931](https://github.com/bagi002/ARMISKOP/issues/931)

## Skala

```text
−100        −50        −15   0   15        50         100
 │Neprijatelj.│  Hladni  │ Neutralni │  Dobri  │Prijateljski│
                          ▲ −8 sada   △ −7,6 sljedeći potez
```

Nivoi postoje u `RELATION_LEVELS` (`shared/diplomacy/relationPolicy.js`):

| Vrijednost | Naziv |
| --- | --- |
| 50 i više | Prijateljski |
| 15 do 50 | Dobri |
| −15 do 15 | Neutralni |
| −50 do −15 | Hladni |
| ispod −50 | Neprijateljski |

Odnos blijedi 5% po potezu ka nuli (`RELATION_DECAY_SHARE`), pa −8 bez drugih uticaja postaje −7,6. Fiksnog praga za sporazum nema: o njemu odlučuje vlada druge države po svojim smjernicama. Zato skala pokazuje nivoe, a uz sporazum piše „odlučuje njihova vlada“, osim ako server može da kaže tačan uslov.

Ispod skale piše šta mijenja odnos: diplomata, sporazum, blijeđenje, posljednji događaji. Svaki red ima iznos.

## Dosije

| Odjeljak | Sadržaj | Danas |
| --- | --- | --- |
| Odnos | skala, uzroci, glavna radnja | Države |
| Sporazumi | važeći i mogući | Sporazumi |
| Ambasada | nivo, diplomate, doprinos po potezu | Ambasade |
| Sunarodnici | broj, položaj, radnje | Sunarodnici |
| Istorija | događaji i završeni predmeti | Arhiva |

## Registar

- Filteri: Sve, Susjedi, Ima sporazum, Ima ambasadu, Naši sunarodnici, Čeka odgovor.
- Republike su jedan red: „Naše republike (6) · najniži odnos −12“. Red se sam otvori ako neka čeka odgovor.
- Kolone: država, odnos, promjena po potezu, sporazumi kao simboli sa nazivom.

## Karta Svijeta

`describeWorldRelation` treba da uzme naziv iz `resolveRelationLevel`. Predznak i dalje određuje nijansu, pa karta izgleda isto.

## Redoslijed rada

1. [#931](https://github.com/bagi002/ARMISKOP/issues/931): isti nazivi.
2. [#915](https://github.com/bagi002/ARMISKOP/issues/915): skala i sklopljene republike.
3. [#883](https://github.com/bagi002/ARMISKOP/issues/883): preseljenje sadržaja u dosije.
