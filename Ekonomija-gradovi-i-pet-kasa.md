# Ekonomija, gradovi i pet kasa

**Važno za igrača**
- Novac dolazi od stanovnika, zaposlenih, fabrika i teritorije.
- Prihod se odmah dijeli na pet kasa i svaka plaća samo svoje.
- Prva fabrika u gradu je najjeftinija. Bolje je imati po jednu u više gradova nego tri u istom.
- Fabrike i infrastruktura propadaju ako u njih ne ulažeš.
- Okupiran grad daje samo 30% prihoda dok tvoja nacionalnost u njemu nema većinu.

**Gdje je u igri:** Država → **Ekonomija** (kartice Novac, Obaveze, Knjiga i, za konfederaciju, Konfederacija). Gradovi su u Država → **Teritorija**.

---

## 1. Kartice Ekonomije

| Kartica | Čemu služi |
| --- | --- |
| **Novac** | Tok novca, raspodjela na kase, stanje kroz posljednjih 12 poteza i do tri izračunata predloga |
| **Obaveze** | Šta se plaća u sljedećem obračunu, a šta kasnije; svaka stavka ima dokument sa detaljima |
| **Knjiga** | Sve stavke prihoda i rashoda |
| **Konfederacija** | Doprinosi, pravila i budžet republika |

- Kad pomjeriš jedan klizač raspodjele, ostali se poravnaju do 100%. **Brava** čuva procenat koji ne želiš mijenjati.
- **Prebaci novac između kasa** odmah premješta novac koji već imaš.
- Najavljeni saldo uključuje i ulaganja koja ministri planiraju.

---

## 2. Odakle dolazi prihod

| Izvor | Iznos po potezu |
| --- | --- |
| Nezaposlen stanovnik | **1 EUR** poreza |
| Zaposlen stanovnik | **2 EUR** poreza |
| Radnik u fabrici | **1,5 EUR** profita, uvećano za produktivnost inženjera |
| Teritorija | **2 EUR** po priznatom km² |
| Dijaspora | 20% poreza sunarodnika, samo za vladu u egzilu |

- Konfederacija nema prihod od teritorije: živi od doprinosa članica.
- **Okupacija:** ako nacionalnost okupatora nema više od 50% stanovnika, porez i profit grada su manji za **70%**.
- **BDP po stanovniku** je bruto prihod poteza podijeljen brojem stanovnika.

> **Primjer.** Puna fabrika nivoa 1 zapošljava 1.500 ljudi. Donosi 2.250 EUR profita i još 1.500 EUR poreza, jer zaposleni plaćaju dvostruko. To je 3.750 EUR po potezu za fabriku od 60.000 EUR, pa se isplati za oko 16 poteza, ne računajući pad XP-a.

---

## 3. Gradovi

- **Umrli:** 0,6% stanovnika po potezu.
- **Rođeni u svijetu:** onoliko koliko je umrlo, plus 0,1% stanovništva.
- Rođeni se dijele gradovima prema infrastrukturi, zaposlenosti i veličini. Infrastruktura najviše utiče, jer ulazi na kvadrat:

```
težina grada = (infrastruktura / 100)² × (1 − 0,75 × nezaposlenost) × √stanovništvo
```

- **Osnuj grad** (Država → Teritorija) pravi nov grad na polju koje držiš. Besplatan je, ali počinje bez stanovnika i infrastrukture.

### Infrastruktura
- Nema gornju granicu i pada **2%** po potezu.
- Cijena raste sa brojem stanovnika i sa već dostignutim nivoom. Klizač u gradu pokazuje cijenu i učinak prije potvrde. Najviše 1.000 poena odjednom.

```
cijena = 0,1 × max(stanovnici, 1.000) × (poeni + (poeni × nivo + poeni × (poeni − 1) / 2) / 100)
```

---

## 4. Fabrike

- **Nova fabrika:** 60.000 EUR. Svaka postojeća u istom gradu poskupljuje sljedeću za 30.000 EUR.
- **XP:** 300 EUR po poenu; pada **1,5%** po potezu. Prelazak sa nivoa L na sljedeći traži 100 × L poena.
- Kad je u gradu više radnih mjesta nego ljudi, radnici se dijele srazmjerno.
- Inženjeri smanjuju potreban broj radnika, cijenu XP-a i pad, a povećavaju profit. Vidi [Univerziteti i inženjeri](https://github.com/bagi002/ARMISKOP/wiki/Univerziteti-i-inzenjeri).

| Nivo | Potreban XP | Radna mjesta | Profit kad je puna |
| --- | --- | --- | --- |
| 1 | 0 | 1.500 | 2.250 EUR |
| 2 | 100 | 2.250 | 3.375 EUR |
| 3 | 300 | 3.750 | 5.625 EUR |
| 4 | 600 | 6.000 | 9.000 EUR |
| 5 | 1.000 | 9.000 | 13.500 EUR |

---

## 5. Pet kasa

| Kasa | Početni udio | Šta plaća |
| --- | --- | --- |
| **Vojska** | 35% | Oružje, modernizacija, održavanje, plate i vazduhoplovne baze |
| **Obrazovanje** | 15% | Gradnja, razvoj i održavanje univerziteta |
| **Industrija** | 20% | Fabrike i njihov XP |
| **Infrastruktura** | 15% | Ulaganja u gradove i rast sopstvene nacije kod kuće |
| **Spoljne obaveze, UN i krediti** | 15% | Doprinos konfederaciji, UN, ambasade, krediti, reparacije, danak i pomoć sunarodnicima |

- **Minimum kase:** ako kasa ne pokriva obavezne troškove, igra joj prije obračuna podigne procenat, a skine ga kasama sa viškom.
- Doprinos konfederaciji naplaćuje se u cijelosti i može odvesti Spoljne obaveze u minus.
- **Budžeti vojski:** kasa Vojska se dalje dijeli pojedinačnim vojskama, najviše 100% ukupno. Neraspoređeni dio plaća, na primjer, vazduhoplovne baze.

---

## 6. Krediti i pomoć

- **Pomoć** je bez povrata i popravlja odnos. **Kredit** ima kamatu 0–1000% i 1–240 rata, jednu po potezu.
- Otplaćen kredit popravlja odnos za 5, a bankrot ga kvari za 20.
- AI država ne nudi kredit istom primaocu češće od jednom u 4 poteza, a poslije odbijanja čeka 12.
- **MMF kredit** mogu tražiti samo članice UN-a, a odobrava ga rezolucija. Ako UN nema novca, kredit se ne isplati.

---

**Povezano:** [Univerziteti](https://github.com/bagi002/ARMISKOP/wiki/Univerziteti-i-inzenjeri) · [Vlada](https://github.com/bagi002/ARMISKOP/wiki/Vlada-kabinet-i-mandati) · [Konfederacija](https://github.com/bagi002/ARMISKOP/wiki/Konfederacija-i-otcjepljenje) · [UN](https://github.com/bagi002/ARMISKOP/wiki/Ujedinjene-nacije)
