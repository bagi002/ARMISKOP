# Standardizacija cijena naoružanja — izvršene promjene

Datum: 26.09.2026.
Status implementacije i povezanih zahtjeva: **In Review**.

## Pravilo cijene

Cijena jednog primjerka je `(ATK × 40 + DEF × 30 + HELTH × 15) × KF`.
KF je 1 za tenkove, oklopna vozila i artiljeriju, a 1,5 za avione,
helikoptere i PVO. Koeficijenti su u backend modulu
[weaponPricingPolicy.js](../../backend/src/models/weaponPricingPolicy.js),
bez prikazivanja ili slanja njihove konfiguracije interfejsu.

Izbor koeficijenata zadržava približan dosadašnji nivo cijena kopnene
opreme u postojećoj bazi. HELTH ima nižu cijenu po jedinici zbog ranijeg
udvostručavanja njegovih vrijednosti. Kategorijski faktor se primjenjuje
poslije ponderisanog zbira.

Jedna politika važi za ručno kreiranje, kataloške i naučene AI modele,
postojeći market, povučene stavke i trenutnu vrijednost opreme u vojskama.
Cijena nastaje iz konačnih parametara, uključujući HELTH balans AI modela.
Poslije starenja parametara izvodi se nova cijena, bez dodatnog popusta.
Uklonjeni su ručni unos cijene, stari cjenovni rasponi i obavezni odnos
cijena/poen. Interfejs dobija procjenu od backenda i zanemaruje zastarjele
odgovore nakon promjene parametara.

## Modernizacija

Ostaju povećanje karakteristika za 20%, najviše tri nivoa i mogućnost
modernizacije dijela količine. Naplata je razlika vrijednosti poslije i
prije poboljšanja, pomnožena brojem primjeraka. Koriste se stvarni parametri
koji će biti sačuvani nakon postojeće normalizacije na osam decimala.

Objedinjeni redovi sabiraju trošak prema svakom izvornom stacku.
Backend sam ponavlja obračun pri izvršenju i naplaćuje državi vlasnici,
odnosno UN trezoru za UN vojsku. Nedovoljan budžet ne mijenja opremu.

Primjer: tenk ATK 80, DEF 90, HELTH 140 vrijedi 8.000. Poslije
modernizacije vrijedi 9.600, pa modernizacija košta 1.600 po primjerku.
Nabavna cijena i naziv ne utiču na taj obračun.

## Izvršena migracija postojeće baze

Migracija `weapon-derived-pricing-v1` izvršena je zasebnom skriptom,
bez pokretanja servera ili frontend aplikacije.

- Rekalkulisano: **28 market stavki** i **75 vojnih stackova**.
- U postojećoj bazi nema naučenih šablona; migracija podržava i njih.
- Broj odstupanja od formule nakon migracije: **0**.
- Osvježeni su zbirni poeni i kategorijski brojevi grupa i vojski.
- ATK/DEF/HELTH, količine, budžeti, datumi i istorija ostali su očuvani.
- Provjere SQLite integriteta i stranih ključeva prošle su.
- Audit marker čuva izvještaj i kontrolni sažetak zaštićenih podataka.

Backup: [before-weapon-pricing-1790437594049.sqlite](../../backend/data/backups/before-weapon-pricing-1790437594049.sqlite).

Cijena živog stacka sada predstavlja njegovu trenutnu vrijednost.
Prethodne vrijednosti cijena dostupne su u backupu. Poeni i dalje imaju
formulu `(ATK + DEF + HELTH) / 3`; nisu zamijenjeni novčanim ponderima.

## Provjere i pregled

Osam novih testova prolazi. Pokrivaju kategorijske faktore, generatore,
starenje, kupovinu, djelimičnu modernizaciju i spajanje, objedinjenu UI
naplatu, UN trezor, nedovoljan budžet, backup, idempotentnost migracije,
hijerarhijske statistike i rollback pri neispravnom integritetu.

U cijelom skupu prolazi **135 od 136 testova**. Ranije postojeći pad ostaje
u `marketBotCatalogPolicies.test.js:37`: očekivanje početne verzije 0 ne
odgovara porodici sa više varijanti dostupnih u početnoj godini. Promjena
cijena ne mijenja izbor verzije ili godine kataloga.

Provjerena je JS/JSX sintaksa, YAML struktura i važeći `refines` odnosi.
Build i aplikacija nisu pokretani; vizuelna provjera čeka čovjeka.

Za pregled su povezani HLR-ovi REQ-008/009/016/017/018/022 i softverski
zahtjevi REQ-SW-014/022/024/030/033/035/083/092/093, svi u statusu
**In Review**. AI je u high-level fajlu promijenio samo statuse. Čovjek
treba da uskladi stare opise ručnog unosa cijene i naplate 30% u
REQ-016/017 sa novim zahtjevom.

Za korišćenje novog obračuna potrebno je ponovo pokrenuti backend/frontend
uobičajenim projektnim skriptama. Uputstva za migraciju druge postojeće baze
nalaze se u [README.md](../../README.md).
