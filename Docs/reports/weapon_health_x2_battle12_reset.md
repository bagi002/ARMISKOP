# Audit HELTH x2 migracije i reseta bitke 12

Datum izvrsavanja: 16. avgust 2026.

Baza: `backend/data/armiskop.sqlite`

Marker: `2026-08-16_weapon-health-x2_battle-12-reset_v1`

## Rezultat

Migracija je primenjena jednom i ponovljeno pokretanje je vratilo
`already_applied`, bez novog mnozenja.

Model baze nema status aktivne/arhivirane simulacije, pa su obradjene obe
sacuvane simulacije (6 i 9), odnosno svo zivo army naoruzanje i cela aktivna i
povucena istorija marketa.

| Metrika | Pre | Posle |
|---|---:|---:|
| Army stack redovi | 570 | 594 |
| Army kolicina | 13.245 | 13.914 |
| Army zbir `HELTH * kolicina` | 280.123,01030918 | 577.472,67202164 |
| Market redovi | 120 | 120 |
| Zbir market HELTH | 8.556,76483114 | 17.113,52966228 |
| Vraceni hrvatski stackovi | 0 | 24 |
| Vracena hrvatska kolicina | 0 | 669 |

Army zbir posle migracije nije samo stari zbir puta dva: pored faktora 2,
vraceno je 669 potpuno obrisanih sredstava, a svih 58 angazovanih stackova obe
strane vraceno je na ATK, DEF i kolicinu iz pre-battle snapshot-a.

## Bitka za Kasarne

| Polje | Stanje posle reseta |
|---|---:|
| Status | `active` |
| Front | 0 km2 |
| Krugovi | 0 |
| Casualty zapisi | 0 |
| Aktivna angazovanja / jedinstvene jedinice | 9 / 9 |
| Napadacka kolicina | 793 |
| Odbrambena kolicina | 669 |
| Hrvatska ukupno, sa 20 sredstava van bitke | 689 |
| Trajni prenos teritorije | 0 km2 |
| Srbija | 88.346 km2 |
| Hrvatska | 56.571 km2 |
| Optimistic version | 4 |

## Market posle faktora 2

| Simulacija | Status stavke | Redovi | Zbir HELTH |
|---|---|---:|---:|
| 6 | aktivne | 34 | 4.961,13109628 |
| 6 | povucene | 24 | 3.433,66691347 |
| 9 | aktivne | 18 | 2.024,68372618 |
| 9 | povucene | 44 | 6.694,04792636 |

Buduca kataloska i naucena izdanja AI market bota primenjuju faktor 2 samo na
konacni HELTH. ATK, DEF i cena ostaju rezultat prethodnog algoritma.

## Integritet i backup

- `PRAGMA foreign_key_check` nema nijednu gresku.
- `PRAGMA quick_check` vraca `ok` i za glavnu bazu i za proverenu sigurnosnu
  kopiju trenutnog stanja.
- Zbirni `points` i svih sest kategorijskih keševa odgovaraju stvarnim
  stackovima za svaku vojsku i grupu (0 nepoklapanja).
- Validna sigurnosna kopija migriranog stanja je
  `backend/data/backups/armiskop-after-health-x2-battle12-reset-2026-08-16T09-59-52-390Z.sqlite`
  (995.328 bajtova).

Prvi pokusaj online backupa je zbog pogresne upotrebe `node-sqlite3` backup
handle-a napravio prazan fajl, iako je transakcija zatim uspesno potvrđena.
Taj fajl je jasno oznacen kao
`backend/data/backups/FAILED-zero-byte-pre-migration-backup-2026-08-16T09-58-34-645Z.invalid`
i nije upotrebljiv za oporavak. Backup helper je nakon toga ispravljen da
eksplicitno izvrsi `step(-1)` i `finish`, uz zabranu prihvatanja fajla velicine
0. Zbog toga ne postoji upotrebljiva kopija stanja neposredno pre ove vec
primenjene migracije; postoji proverena kopija stanja neposredno posle nje.

## Provere koda

Izvrsene su staticke Node.js sintaksne provere migracionih i izmenjenih model
fajlova, provjera whitespace gresaka u izmenjenim fajlovima, kontrola PUML
granica i read-only SQL invarijanti. Build, aplikacija i test suite nisu
pokretani u skladu sa projektnim uputstvima.
