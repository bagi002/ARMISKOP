# Vojska, hijerarhija i naoružanje

**Važno za igrača**
- **Vojnik je čovjek sa puškom.** Bez pušaka jedinica nema borbenu vrijednost, pa prvo kupi njih.
- Tip jedinice određuje koliko teškog naoružanja može nositi. Višak ide u Rezervu.
- Rezerva se ne bori i ne ulazi u poene vojske, a oružje u njoj brže stari.
- Vojska se plaća svakog poteza: plate, održavanje i obaveze po ugovorima.
- Modernizacija je često jeftinija od novog oružja, ali je moguća najviše tri puta.

**Gdje je u igri:** Država → **Ministarstvo odbrane** → izabrana vojska.

---

## 1. Stranica vojske

| Kartica | Čemu služi |
| --- | --- |
| **Pregled** | Koga imam, šta mi fali, koliko vrijedi i koliko košta |
| **Raspored** | Sastav vojske kao Stablo, Karta ili Spisak |
| **Naoružanje** | Sve oružje, šta je zastarjelo i šta čeka obnovu |
| **Nabavke** | Naručeno i šta stiže |
| **General** | Ciljevi i ovlaštenja AI Generala |

Najkorisnije radnje:
- **Popuni iz Rezerve** i **Zamijeni jačim** besplatno koriste ono što već imaš.
- **Naruči** otvara Vojni market sa popunjenim zahtjevom.
- **Modernizuj** plaća nadogradnju postojećih komada.
- **Presortiraj po elitnosti** i **Uzmi jače** daju najbolje oružje najboljim jedinicama.
- U Rasporedu možeš označiti više jedinica i zadati im istu radnju, najviše 200 odjednom.

---

## 2. Hijerarhija

Vojska može imati najviše **4 nivoa** formacija.

| Vid | Nivo 1 | Nivo 2 | Nivo 3 | Nivo 4 |
| --- | --- | --- | --- | --- |
| **Kopnena vojska** | bataljon | brigada | divizija | armija |
| **RV i PVO, avijacija** | eskadrila | puk | divizija | vazduhoplovna armija |

- Igra sama daje broj i naziv formaciji. Ručno upisan naziv ostaje.
- Formacija nosi tip jedinica koje čine više od polovine ljudstva. Inače je **Mješovita**.
- **Reorganizacija** nudi male izmjene, novi sastav ili samo premještanje jedinica.
- **Zadaj prostor** određuje dio države za koji formacija odgovara. Granicu pomjeraš mišem na karti, a **Rasporedi ponovo** dijeli prostor iznova.

---

## 3. Tipovi jedinica

Bataljon ima od **50 do 1.500** ljudi. U tabeli je najveći broj komada na **100 naoružanih vojnika**. Pušaka uvijek može biti koliko i ljudi.

| Tip | Uobičajeno ljudi | Oklopna vozila | Tenkovi | Artiljerija | PVO | Helikopteri | Avioni |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Pješadijska** | 600 | 2 | – | 1 | 0,5 | – | – |
| **Motorizovana** | 600 | 5 | – | 1 | 0,5 | – | – |
| **Mehanizovana** | 550 | 8 | 2 | 1 | 1 | – | – |
| **Oklopna** | 450 | 3 | 10 | 0,5 | 0,5 | – | – |
| **Artiljerijska** | 400 | 2 | – | 6 | 1 | – | – |
| **PVO** | 300 | 1 | – | – | 5 | – | – |
| **Vazduhoplovna** | 300 | – | – | – | 1 | – | 5 |
| **Helikopterska** | 300 | – | – | – | 1 | 5 | – |
| **Specijalna** | 200 | 3 | – | 0,5 | 1 | 1 | – |

> **Primjer.** Oklopni bataljon sa 450 ljudi i 450 pušaka nosi do 45 tenkova. Ako ima samo 300 pušaka, nosi do 30.

Uz uništeno oružje gine i posada: 3 čovjeka po tenku, 2 po oklopnom vozilu, artiljeriji, PVO sistemu i helikopteru, a 1 po avionu i pušci.

---

## 4. Ljudstvo i spremnost

- **Mobilizacija** uzima stanovnike iz gradova. Moguća je samo u svom gradu koji država i drži. Konfederacija mobiliše u gradovima članica.
- Demobilisani vojnici se vraćaju u gradove kao nezaposleni.
- **Elitnost** ima četiri stepena: Redovna, Veteranska, Elitna i Gardijska. Novo oružje prvo dobijaju najelitnije jedinice.

| Stanje | Plata po vojniku | Održavanje oružja | Dodatno habanje | U poenima vojske |
| --- | --- | --- | --- | --- |
| **Aktivno** | 2 EUR | 2,5% cijene | – | 100% |
| **Rezervni sastav** | 0,4 EUR | oko 0,83% cijene | +10% | 60% |
| **Rezerva** (samo oružje) | – | 0,5% cijene | +50% | 0% |

- Iz aktivnog sastava u Rezervu oružje ide **1 potez**. Iz Rezerve se vraća **2 poteza**.
- Prelazak jedinice u rezervni sastav ili iz njega traje **2 poteza**.
- **Budžet vojske:** svaka vojska dobija dio kase Vojska. Kupovina i modernizacija su moguće samo ako ostaje dovoljno za sljedeći obračun.

---

## 5. Naoružanje

Svaki model ima napad (ATK), odbranu (DEF) i izdržljivost (HELTH).

| Vrsta | ATK | DEF | HELTH |
| --- | --- | --- | --- |
| **Puške** | 0,3–1,8 | 0,2–1,2 | 0,5–2,4 |
| **Oklopna vozila** | 10–40 | 12–50 | 16–62 |
| **Artiljerija** | 25–95 | 7–30 | 25–80 |
| **Tenkovi** | 35–110 | 45–120 | 62–180 |
| **PVO** | 20–85 | 35–115 | 34–84 |
| **Helikopteri** | 40–125 | 20–72 | 50–150 |
| **Avioni** | 65–210 | 30–98 | 126–261 |

- Ovo su granice običnih modela. Poseban ili premijum model može ih preći najviše za **20%**, ali se svaki dio preko granice plaća više puta skuplje.
- **Poeni komada** služe za poređenje oružja i vojski:

```
poeni = (ATK + 0,8 × DEF + 0,3 × HELTH) / 3
osnovna cijena = (120 × ATK + 90 × DEF + 45 × HELTH) × faktor vrste
```

Faktor vrste je 0,6 za puške, 1,5 za PVO, helikoptere i avione, a 1 za ostalo.

### Starenje

| Starost | U vojsci, godišnje | Na marketu, godišnje |
| --- | --- | --- |
| do 10 godina | 1,5% | 1% |
| 10 do 20 godina | 3% | 2% |
| preko 20 godina | 5% | 4% |

- Oružje u vojsci ne pada ispod 25% svoje vrijednosti, a na marketu ispod 40%.
- **Zastarjelo** je staro bar 20 godina bez modernizacije. **Pohabano** ima manje od 70% početne vrijednosti.
- **Pokaži za obnovu** izdvaja oružje koje vrijedi zamijeniti ili modernizovati.

### Modernizacija
- Podiže osobine za **20%** po nivou i skida do 4 godine habanja. Cijena je razlika nove i stare cijene.
- Najviše su **3 nivoa**. Nije moguća kad je oružje već na apsolutnom maksimumu; tada nosi oznaku „za zamjenu“.
- Poznati modeli dobijaju prave nazive, na primjer T-55 → T-55M → T-55AM2 → T-55AMV.
- **Modernizuj iz Rezerve** je drugačije: besplatno mijenja slabije komade jačim koje već imaš u Rezervi.

### Prodaja
Trećoj strani se prodaje za **80%** tržišne cijene, a drugoj državi za **80 do 110%**. Trgovinski sporazum snižava cijenu za 5%.

---

## 6. Oznake na mapi

- Simbol u okviru je tip jedinice, a oznaka iznad njega veličina: **II** bataljon, **X** brigada, **XX** divizija, **XXX** armija.
- Traka popunjenosti je zelena od 75%, narandžasta od 40%, a crvena ispod toga.
- Prozirna jedinica sa katancem je rezervni sastav. Ukrštene sablje su bitka, a strelica unazad povlačenje.

---

**Povezano:** [Vojni market](https://github.com/bagi002/ARMISKOP/wiki/Vojni-market-i-kompanije) · [Kretanje i bitke](https://github.com/bagi002/ARMISKOP/wiki/Kretanje-magla-rata-i-bitke) · [Ekonomija](https://github.com/bagi002/ARMISKOP/wiki/Ekonomija-gradovi-i-pet-kasa)
