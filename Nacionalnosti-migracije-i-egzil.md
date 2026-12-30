# Nacionalnosti, migracije i egzil

**Važno za igrača**
- Svaki grad ima svoj nacionalni sastav. On odlučuje o kazni okupacije, ustanku i ujedinjenju.
- Grad u kojem jedna tuđa nacija pređe **35%** može podići ustanak ako ta nacija ima vladu u egzilu.
- Ljudi se sele zbog nezaposlenosti, okupacije i rata. Posao i infrastruktura ih zadržavaju.
- Država bez teritorije ne nestaje: postaje **vlada u egzilu** i može se vratiti.

**Gdje je u igri:** Država → Narod i stranica grada. Prikaz Nacionalnosti na Mapi. Pomoć sunarodnicima je u Država → Odnosi → dosije države → **Sunarodnici**.

---

## 1. Kako se mijenja sastav grada

Svaki potez redom: umiranje, selidbe, rođeni, pa asimilacija.

- **Udio rođenih** kaže koje će nacionalnosti biti nova djeca. Možeš ga podići za svoju naciju, najviše 100 poena odjednom. U tuđoj državi je **tri puta skuplje** i plaća se iz Spoljnih obaveza.
- **Asimilacija** postoji samo uz ministra sa perkom **Integrator**: do 1% manjina po potezu, u neokupiranim gradovima.

```
cijena = 0,2 × max(stanovnici, 1.000) × poeni × (1 + (sadašnji udio + poeni / 2) / 100)
```

## 2. Zašto se ljudi sele

| Selidba | Kada | Koliko po potezu | Kuda |
| --- | --- | --- | --- |
| **Unutar države** | Nezaposlenost 5 poena iznad prosjeka države | 2% nezaposlenih | Domaći gradovi ispod prosjeka |
| **Iz okupacije** | Grad je okupiran | 2% stanovnika | Neokupirani gradovi matične države |
| **Po svijetu** | Nezaposlenost iznad svjetskog prosjeka | Do 0,5% | Gradovi ispod prosjeka |
| **Zbog rata** | Država je u ratu | 1% ako gubi, inače 0,5% | Države u miru ili one koje pobjeđuju |
| **Zbog ustanka** | Traje rat iz ustanka | 3% naroda ustanika i 3% ostalih | Svako ka svojoj strani |

---

## 3. Pomoć sunarodnicima

- **Podigni udio rođenih** u tuđoj državi.
- **Osnuj vladu u egzilu:** najmanje 10.000 EUR početnog novca. Biraš državu u kojoj djeluje.
- **Finansiraj ustanak:** sunarodnici moraju činiti **više od 35%** grada. Ministar sa perkom **Red i mir** kod protivnika diže taj prag do 47%. Cijena je pola EUR po stanovniku ustaničkih gradova, a najmanje 20.000 EUR.

### Ujedinjenje dvije države
Moguće je kad obje imaju istu titularnu nacionalnost, nisu u konfederaciji, odnos je **bar 60**, nisu u međusobnom ratu, a ona koja se pripaja nije ni u kakvom ratu. Ponuda važi 2 poteza. AI pristaje ako je druga strana bar jednako jaka.

---

## 4. Vlada u egzilu

Obična država koja ostane bez ijednog polja postaje vlada u egzilu.

- **Prihod:** 20% poreza svojih sunarodnika u državi koju je izabrala.
- **Novac:** višak iz ostalih kasa sam se preliva u Vojsku (75%) i Infrastrukturu (25%). Dok traje rat iz ustanka, sve ide u Vojsku.
- **Tajnost:** u Samostalnoj i Mrežnoj igri tuđe vlade u egzilu nisu u Registru država ni u Statistici. Hronika piše samo o „naoružanim grupama“.

### Gerila
- Kupuje samo **puške**. Prva jedinica nastaje već od 100 pušaka, a bataljoni su upola manji.
- Otkriva se samo sa istog ili susjednog polja.
- Država domaćin je može napasti i bez rata. Gerila tada ima prednost zasjede od **1,5 puta**, a odnos pada za 10.
- Pravila gerile važe u ratu iz ustanka dok ne skupi 6 jedinica; poslije toga gradi običnu vojsku.

### Ustanak
Oko svakog ustaničkog grada odmah se zauzima teritorija, zavisno od broja sunarodnika u njemu:

| Sunarodnika u gradu | Prstenova polja oko grada |
| --- | --- |
| do 20.000 | 1 |
| do 60.000 | 2 |
| više od 60.000 | 3 |

Država se može vratiti i mirovnim sporazumom, odredbom **Obnova države bez teritorije**.

### Balkanika: ograničenja za AI
Kad ove države vodi igra, ustanak ne mogu pokrenuti prerano. Igrač nema ova ograničenja.

- **Srbija** u Hrvatskoj i Bosni i Hercegovini, i **Hrvatska** u Bosni i Hercegovini: novac tek kad i same izađu iz Jugoslavije, jedinice kad domaćin proglasi nezavisnost, a ustanak kad je domaćin nezavisan i na njegovoj teritoriji nema savezne vojske.
- **Albanija** u Srbiji ili Jugoslaviji: novac kad počne raspad, jedinice 3 godine, a ustanak 5 godina poslije nastanka krnje federacije.

---

**Povezano:** [Ekonomija](https://github.com/bagi002/ARMISKOP/wiki/Ekonomija-gradovi-i-pet-kasa) · [Konfederacija](https://github.com/bagi002/ARMISKOP/wiki/Konfederacija-i-otcjepljenje) · [Diplomatija i mir](https://github.com/bagi002/ARMISKOP/wiki/Diplomatija-i-mirovni-sporazumi) · [Kretanje i bitke](https://github.com/bagi002/ARMISKOP/wiki/Kretanje-magla-rata-i-bitke)
