# Kretanje, magla rata i bitke

**Važno za igrača**
- Naredbe se izvršavaju u obračunu poteza, zajedno sa naredbama svih drugih država.
- Formacija ide brzinom **najsporije** kopnene jedinice. Pješadija usporava tenkove.
- Napadač odustaje ranije od branioca, pa napadaj sa jasnom nadmoći.
- Branilac na svojoj zemlji ima +15% odbrane, a garnizon u gradu +20%.
- Grad bez branioca pada čim mu neprijatelj priđe na 10 km.
- AI General može voditi vojsku umjesto tebe, sa ovlaštenjima koja mu ti daš.

**Gdje je u igri:** **Mapa** za kretanje i naredbe, **Ratovi i bitke** za stanje rata, a Ministarstvo odbrane → vojska → **General** za AI Generala.

---

## 1. Naredbe

Izaberi jedinicu na mapi, pa naredbu i cilj. Prije potvrde vidiš koliko poteza treba i kakav je odnos snaga.

| Naredba | Prečica | Šta radi |
| --- | --- | --- |
| **Kreni** | K | Ide na izabrano polje |
| **Napadni** | N | Napada neprijateljsku jedinicu ili grad |
| **Garnizon** | G | Ulazi u grad i brani ga |
| **Drži poziciju** | – | Ostaje na mjestu |
| **Patrola** | – | Kreće se između dvije zadate tačke |
| **Pridruži se bici** | – | Pojačava bitku koja traje |
| **Povlačenje** | – | Izlazi iz borbe |
| **Premjesti u bazu** | G za avijaciju | Seli avijaciju ili helikoptere u drugu bazu za 1 potez |

- Ako je naredba zaključana, uz nju piše razlog.
- **Ponovi potez** na mapi prikazuje kretanja i bitke posljednjeg obračuna.
- Mapu možeš suziti na kopnenu vojsku ili na RV i PVO.

### Brzina
Jedno polje ima 100 km².

| Tip jedinice | Polja po potezu |
| --- | --- |
| Motorizovana | 12 |
| Mehanizovana, oklopna | 10 |
| Artiljerijska, PVO, specijalna | 8 |
| Pješadijska i mješovita | 6 |

Rezervni sastav ide upola sporije i može se premjestiti samo u svoj grad.

---

## 2. Teritorija

- Jedinica smije na svoju teritoriju i tamo gdje ima **pravo prolaza**. U ratu smije i kod neprijatelja i ratnih saveznika.
- Ako pravo prolaza istekne, jedinica se sama vraća.
- Jedinica usput zauzima prazna neprijateljska polja oko sebe. Gradove tako ne zauzima.
- **Džep:** odsječena teritorija bez gradova i jedinica prelazi neprijatelju.
- **Pad grada:** rezervni sastav i avijacija u njemu gube **polovinu** ljudi i tehnike i bježe u najbližu bazu.
- **Vazduhoplovna baza:** svaki grad je baza. Nova van grada košta **120.000 EUR** i 3.000 EUR po potezu. Avijacija iz nje djeluje do **150 km**.
- Jedinicu možeš poslati savezniku kojeg vodi igra. Komandu zadržavaš, a zbog toga ne ulaziš u rat.

---

## 3. Magla rata

U Samostalnoj i Mrežnoj igri vidiš samo dio tuđih snaga:

| Izvor | Koliko daleko vidi |
| --- | --- |
| Tvoja i saveznička teritorija | 2 polja |
| Jedinica | 3 polja |
| Vazduhoplovna baza | 5 polja |
| Bitka u toku | 1 polje |
| Tuđa gerila | samo isto ili susjedno polje |

GM vidi sve.

---

## 4. Objava rata

Prije potvrde igra pokazuje odnos snaga i šta gubiš objavom.

- Odnos sa protivnikom pada za **60**.
- Saveznici dobijaju poziv i imaju 1 potez za odgovor. Odbijanje im kvari odnos s tobom za 40 i reputaciju za 15.
- Ako time kršiš pakt ili savez, gubiš **25** reputacije i 5 odnosa sa **svim** državama.

Na stranici rata stoje snage strana, bitke, pregovori i ocjena **ko je bliži porazu**. Na ekranu Ratovi i bitke su kartice Aktivni, Mir u toku i Istorija, a u **Prijetnjama** vidiš države koje bi te mogle napasti.

---

## 5. Bitka

Bitka počinje kad se protivničke jedinice nađu na **30 km**.

| Strana | Gubi bitku kad joj snaga padne na |
| --- | --- |
| **Napadač** | 40% početne |
| **Branilac** | 25% početne |

Poražena jedinica se povlači najmanje **50 km**. Ako je opkoljena, probija se uz gubitak **30%**. Ako nema svoje teritorije na koju bi otišla, uništena je.

### Runda
1. Avioni dijele napad između neprijateljske avijacije i kopna. PVO gađa samo ciljeve u vazduhu.
2. Odbrana umanjuje napad prema formuli ispod.
3. Sreća mijenja ishod najviše za **15%** u oba smjera.
4. Strana u jednoj rundi gubi najviše **35%** izdržljivosti.

```
probijanje = napad × napad / (napad + 4 × odbrana)
```

> **Primjer.** Napad 1.000 protiv odbrane 250 daje probijanje 500. Protiv odbrane 1.000 daje samo 200. Zato slab napad na utvrđenog branioca troši vojsku, a malo šta postiže.

- Kopnena vatra helikoptere pogađa teže: za njih troši dvostruko više snage.
- **Povuci se na vrijeme.** Kad je jedinica već opkoljena, ne možeš je sam povući: izlazi tek probojem poslije poraza. Avijacija ostaje u bazi.

---

## 6. AI General

General izvršava ono što mu dozvoliš, uvijek ovim redom: povlači zastarjelo, popunjava, regrutuje, reorganizuje, modernizuje, kupuje, vraća iz rezerve, pa kreće i napada.

### Stilovi

| | Štedljivo | Uravnoteženo | Borbeno |
| --- | --- | --- | --- |
| Snaga koju čuva u rezervi | 35% | 20% | 10% |
| Potrebna nadmoć za napad | 2,5× | 1,5× | 1,2× |
| Dio budžeta za kupovinu | 20% | 50% | 80% |
| Regrutacija | 5% | 20% | 40% |
| Aktivni sastav | 30% | 50% | 80% |
| Popuna jedinica | 70% | 90% | 100% |

**Prilagođeno** ti daje sve opcije pojedinačno, a **Isključi sve** vraća vojsku pod tvoju ruku.

### Ciljevi
Odbrana cijele države, Odbrana granice ili zone, Napad na državu, Zauzmi gradove, Pomoć savezniku, Strateška rezerva, Oslobodi okupirano i Priprema napada. Ciljeva može biti više, poredanih po važnosti.

### Kako razmišlja
- U ratu ne pojačava bitku sa manje od polovine protivničke snage i povlači se prije sloma.
- U miru raspoređuje bataljone po gradovima, jače prema neprijateljima.
- General koji smije pomjerati jedinice nije vezan za prostor koji je zadat formaciji.
- Prvo gradi kopnenu vojsku, najmanje 1.000 poena, a tek onda avijaciju. Drži odnos kopnene vojske prema RV i PVO bar **3 : 1**.
- Kad ima novca, cilja **1,1 puta** jaču vojsku od najjačeg susjeda.

| Pješadija | Mehanizovana | Avijacija | Artiljerija | PVO | Oklopna | Helikopteri |
| --- | --- | --- | --- | --- | --- | --- |
| 26% | 16% | 14% | 12% | 12% | 10% | 10% |

Ovo je sastav kojem general teži. Dobar je i kao polazna tačka kad vojsku gradiš sam.

---

**Povezano:** [Vojska i naoružanje](https://github.com/bagi002/ARMISKOP/wiki/Vojska-hijerarhija-i-naoruzanje) · [Diplomatija i mir](https://github.com/bagi002/ARMISKOP/wiki/Diplomatija-i-mirovni-sporazumi) · [Nacionalnosti i gerila](https://github.com/bagi002/ARMISKOP/wiki/Nacionalnosti-migracije-i-egzil)
