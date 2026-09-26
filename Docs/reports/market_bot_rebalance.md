# Rebalans AI market bota

Primenjeno 26.09.2026. na simulaciju **Ostrvo (23)**, datum igre **jul 1988**.
Povucene su 23 prethodne AI stavke i objavljene 32 nove. Stare stavke ostaju
u istoriji sa svojim parametrima, cenama i brojem prodatih primeraka.

## Sta je promenjeno

- Svih **112 porodica / 282 verzije** koristi isti obracun snage prema godini
  verzije i profilu porodice. Broj buducih verzija vise ne odredjuje snagu
  starog modela. Brojcana cena promenjena je kod 279 verzija; tri zadrzavaju
  iste vrednosti zbog zaokruzivanja.
- ATK, DEF i osnovni HELTH interpoliraju se iz kategorijskih opsega;
  kataloski HELTH dobija postojeci faktor 2 jednom. Cena ostaje
  `(40 × ATK + 30 × DEF + 15 × HELTH) × KF`, sa dogovorenim KF 1 / 1.5.
  Cene nemaju dodatni faktor tehnoloske epohe: epoha utice samo na parametre.
- Ponuda cuva jeftiniji, srednji i skuplji nivo unutar svake kategorije,
  prema tri trecine njenog dostupnog raspona cena. Prazni nivoi se preskacu.
  Dopuna bira najmanje zastupljeni nivo. Povlacenje ne sme izgubiti vec
  pokriven nivo ili dostignuti prag raznovrsnosti.
- Pri iscrpljenom katalogu neaktivna porodica ponovo se moze izdati nakon
  24 meseca. Redovno izdanje zamenjuje kandidata umesto neogranicenog rasta.
- U panelu postoji **Rebalansiraj i osvezi ponudu** za kasnija osvezavanja
  ukljucenog bota. Koristi najnovije verzije dozvoljene datumom simulacije.

[Kompletan katalog: parametri i cene pre/posle](market_bot_catalog_rebalance.csv)

## Aktivna ponuda nakon primene

| Kategorija | Broj modela | Najniza cena | Najvisa cena |
|---|---:|---:|---:|
| aircraft | 5 | 19140 | 20805 |
| armored_vehicles | 5 | 2700 | 3340 |
| artillery | 6 | 2900 | 4690 |
| helicopters | 4 | 10800 | 12240 |
| pvo | 6 | 7995 | 9255 |
| tanks | 6 | 7180 | 9870 |

## Ocuvani podaci i provere

Migracija je pre commit-a proverila da su sve tabele van marketa i metapodataka
bota nepromenjene, ukljucujuci vojske, bitke, naucene sablone, budzete i datum
simulacije. Rucne i naucene market stavke nisu rebalansirane ovim korakom.
Sve stare market stavke zadrzavaju prethodne podatke osim polja povlacenja.
Nove stavke imaju nula prodaja, nov identitet i tekuci datum igre.

Prosla su **144/144 backend testa**, ukljucujuci ceo katalog, sve godine
1950–2030, 60 uzastopnih osvezavanja, cenu iz konacnih parametara, refresh,
backup, rollback pri namernoj gresci i idempotentnost migracije.
SQLite provere integriteta i stranih kljuceva su prosle. Aplikacija i build
nisu pokretani. Root sh skripte ne zahtevaju izmenu.

Backup pre primene:

`/home/bagi/Desktop/ARMISKOP/backend/data/backups/market-rebalance-1790439494485.sqlite`

Ponovljena samostalna migracija prepoznaje trajni marker i ne dodaje duplikate.
REQ-022 i povezani REQ-SW-033/034/094/095/096 su **In Review** za pregled coveka.
Azurirani su runtime, class i block dijagrami i README.
