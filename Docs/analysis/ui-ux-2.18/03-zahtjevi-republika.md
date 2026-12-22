# Zahtjevi republika: zajednička odluka i trajna pravila

Tiketi: [#887](https://github.com/bagi002/ARMISKOP/issues/887), [#899](https://github.com/bagi002/ARMISKOP/issues/899)

## Zašto

U 28 poteza probne partije 42 od 71 odluke bili su zahtjevi republika. Na potezu 28 svih šest traži doprinos 91%, a sada plaćaju 94%.

## Zajednička odluka

```text
Republike traže doprinos 91%              sada 94% · rok potez 29
Republika        Odnos  Prihvatiš  Odbiješ   Odgovor
NR Srbija         ...      +3        −6      [Odbij     v]
NR Hrvatska       ...      +3        −6      [Odbij     v]
NR Makedonija     ...      +3        −6      [Prihvati  v]
...
[Pošalji 6 odgovora]  [Prihvati sve]  [Odbij sve]  [Napravi trajno pravilo]
```

Vrijednosti +3 i −6 su `rightsDemandAccepted` i `rightsDemandRejected` iz `shared/diplomacy/relationPolicy.js`. Prikaz ih čita odatle, jer se mogu promijeniti.

Zahtjevi se spajaju kad su ista vrsta (`confederation_rights_demand`), isti primalac i isti potez nastanka. Različiti uslovi ne sprečavaju spajanje: svaki red pokazuje svoj zahtjev, a razlika prema većini je istaknuta.

### Slanje

- Jedan zahtjev serveru nosi spisak `{ decisionId, answer, contributionPercent }`.
- Svaki odgovor ima svoju transakciju i koristi postojeći put odgovora. Neuspjeh jednog ne poništava ostale.
- Već riješena odluka vraća se kao „već odgovoreno“, pa ponovljeno slanje ne pravi štetu.
- Prije slanja vidi se ukupna posljedica: promjena prihoda konfederacije i koliko republika ostaje nezadovoljno.

## Trajna pravila

| Uslov | Radnja |
| --- | --- |
| Traženi doprinos je najmanje X% | Prihvati |
| Traženi doprinos je ispod X% | Odbij ili ponudi X% |
| Zahtjev traži i nova prava | Uvijek pitaj mene |

- Pravilo važi za sve ili za izabrane republike. Posebno pravilo ima prednost nad opštim.
- Igrač može dodati zaštitu: „pitaj me ako je odnos ispod 0“. Ponovljeno odbijanje može gurnuti republiku ka izlasku, pa je zaštita u početku uključena.
- Nezavisnost, rat, mir i pristup konfederaciji nikad nisu pokriveni pravilom.
- Izvještaj poteza navodi: „Pravilo je odbilo 5 zahtjeva, odnos −6 sa svakom“.

## Redoslijed rada

1. Zajednički prikaz sa pojedinačnim slanjem.
2. Grupno slanje.
3. Trajna pravila i njihov trag u izvještaju poteza.
