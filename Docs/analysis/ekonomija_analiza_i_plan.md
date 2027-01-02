# Ekonomija: reforma oko inženjera

Tiket: [#1161](https://github.com/bagi002/ARMISKOP/issues/1161). Verzija koda: 2.31.0. Scenario mjerenja: Balkanika 1945 (`balkan-1950`).
Čitljivija verzija sa grafikonima i računicom koju možeš sam pomjerati: <https://bagi002.github.io/ARMISKOP/ekonomija/>.

Ovo je analiza i plan. Kod igre, zahtjevi i dijagrami ovim tiketom nisu mijenjani.

## 1. Ukratko

Vlasnik je 2.1.2027. odbacio raniji plan (sopstveno stanovništvo, selo, infrastruktura i fabrike, trgovina, ratna šteta, vojna industrija, podjela države i naroda). Reforma se gradi samo oko četiri stavke:

1. **Inženjeri i perkovi.** Inženjer dobija struku, a perkove zarađuje radom na mjestu na koje ga pošalješ.
2. **Naučni centri pri univerzitetima.** Inženjeri u njima dižu tehnologiju zemlje u šest grana sa različitim učinkom.
3. **Razvojne kompanije.** Biroi, laboratorije i računarske kuće u kojima rade samo inženjeri. Prihod zavisi od nivoa kompanije i od nivoa svakog inženjera.
4. **Limit inženjera u fabrici** po njenom nivou.

**Cilj nije veći prihod, nego održivost.** Ulaganje mora imati smisla i poslije trideset godina, bez plafona na kojem država nema šta da radi sa novcem.

**Danas plafon postoji i traje trideset godina.** Od 1964. do 1995. posljednji EUR uloženog godišnjeg prihoda vrati oko 0,15 EUR, a isplativo novo ulaganje postoji za samo 1–4 % prihoda. Rast se ugasi sa oko 4 % godišnje na 0,7 %.

**Sa reformom ulaganje zadržava smisao.** Posljednji EUR 1988. vrijedi 0,55 i dalje raste, a rast ostaje ravnomjeran, oko 5 % godišnje. Stvarni BDP ovih država od 1952. do 1967. rastao je 4–7 % godišnje.

**Cijena toga.** Kompanije 1987. nose dvije trećine prihoda, Albanija i dalje zaostaje, a uticaj na vojsku još nije mjeren.

## 2. Kako je mjereno

- **Danas:** dvije partije od 1945. do 1989, odnosno 1995, u kojima AI vodi sve države, kod verzije 2.31.0.
- **Proba:** iste dvije partije u kopiji igre izvan projekta, sa ugrađenim centrima, kompanijama i limitom. AI ministri industrije i obrazovanja dobili su ponude za nova ulaganja i sami odlučuju.
- **U probi su** limit u fabrici, centri, kompanije, struke (samo odnos 100 % ili 60 %) i dvije grane tehnologije: industrija i računarstvo.
- **U probi su i tri nova perka:** Konstruktor, Istraživač i Vođa tima.
- **U probi nisu** ostale četiri grane, ostali perkovi, razlike među vrstama kompanija, prelaz u započetim partijama i ekrani.
- Prihod na svim tabelama je godišnji zbir poreza, fabrika, kompanija i tehnologije, u milionima EUR, bez prihoda od teritorije i umanjen za opremu istraživača.

## 3. Šta danas ne valja

| 1967, prosjek dvije partije | Inženjera | U fabrikama | Fabrika sa inženjerima i bez njih |
|---|---|---|---|
| SFRJ | 798 | 742 | 162 |
| Rumunija | 1.233 | 1.225 | 36 |
| Grčka | 626 | 618 | 40 |
| Bugarska | 684 | 676 | 34 |
| Mađarska | 532 | 524 | 31 |
| Albanija | 35 | 27 | 18 |

- **Nema limita.** Najpunija fabrika ima 88 inženjera, a polovina svih radi u fabrikama sa više od 20 njih.
- **Svaki sljedeći donosi manje.** Učinak raste po krivoj max × (1 − e^(−zbir nivoa ÷ 30)) (`shared/education/engineerSkillPolicy.js`). U fabrici nivoa 8 deveti inženjer donosi 1.912 EUR po potezu, a četrdeseti 360.
- **Perkovi uglavnom ne rade.** Svaki inženjer ima perk vezan za ministarstvo (`shared/government/governmentCatalog.js`), a država ima 8 funkcija. Više od 97 % perkova se nikad ne koristi. Inženjer u fabrici dobija 1 poen perka po potezu (`perkProgressPolicy.js`), pa za karijeru od 40 poteza ne pređe nivo 2.
- **Znanje ne ostaje.** Kad inženjer ode u penziju, njegov učinak nestaje.
- **Novac nema gdje.** Na univerzitete odlazi 30–40 % prihoda šest država od 1951, a rast padne sa oko 4 % godišnje u drugoj polovini pedesetih na 1–1,5 % poslije 1964.

Ispravka saveznih ulaganja (#1162), najteži nalaz prethodne analize, već je objavljena u verziji 2.31.0 i uključena je u sve brojke ovdje.

## 4. Inženjeri i perkovi

**Struka.** Dobija se diplomom i ne mijenja se: industrija, gradnja, energetika, medicina, računarstvo ili vojna tehnika. U centru i kompaniji svoje struke inženjer radi punom snagom, a u tuđoj 60 %. U fabrici struka nije važna. Univerzitet se usmjerava na struke istim ekranom kojim se danas usmjerava na vještine (REQ-SW-260, REQ-SW-1479).

**Perkovi.** Do tri po inženjeru. Perk radi samo u svojoj vrsti mjesta, a drugdje miruje.

| Kad | Radi u | Perk | Šta donosi |
|---|---|---|---|
| diploma | fabrici | Racionalizator, Proizvođač, Razvojni, Održavalac | četiri današnje vještine, iste formule |
| nivo 5 i 8 | fabrici | Majstor pogona | njegova vještina vrijedi 25 % više |
| | | Poslovođa | ostali inženjeri u fabrici stiču 20 % više iskustva |
| nivo 5 i 8 | naučnom centru | Istraživač | 25 % više poena istraživanja |
| | | Mentor | diplomci tog univerziteta kreću sa 10 % više iskustva |
| nivo 5 i 8 | razvojnoj kompaniji | Konstruktor | 10 % više prihoda od njega |
| | | Vođa tima | 5 % više prihoda od njega i još dvoje kolega |

Nivoi 5 i 8 su izabrani prema mjerenju: 1967. nivo 5 ima 88 % inženjera, a nivo 8 samo 21 %. Vladin perk (REQ-SW-309) ostaje kakav jeste i ne troši nijedno od ova tri mjesta. U probi su radili Konstruktor, Istraživač i Vođa tima, a ostali nisu.

**Radno mjesto.** Inženjer ima jedno: fabrika, centar, kompanija ili vlada. Raspored ga šalje tamo gdje državi najviše vrijedi, a mijenja mjesto samo ako novo vrijedi bar 30 % više. Igrač ga može premjestiti i zaključati.

**Održivost školovanja.** Jedan inženjer državu košta 18.000–35.000 EUR (održavanje i čuvanje nivoa univerziteta podijeljeno na diplomce), odnosno 457–882 EUR po potezu karijere na univerzitetima nivoa 1–10. Mjesto koje donosi manje od toga nije vrijedno školovanja. Danas je to slučaj sa većinom mjesta u punim fabrikama.

## 5. Naučni centri i tehnologija zemlje

- Jedan centar po univerzitetu, nivo ne može preći nivo univerziteta. Gradnja 80.000 EUR, poen nivoa 400 EUR, pad 1,5 % po potezu, isti pragovi nivoa kao kod fabrike.
- 3 mjesta po nivou. Oprema košta 300 EUR po istraživaču i potezu.
- Istraživač donosi nivo^0,75 poena, van struke 60 % od toga.
- Nivo *n* grane traži ukupno 250·n·(n+1)·√(stanovnika ÷ 600.000) poena. Svaki sljedeći nivo je skuplji.
- Znanje zastarijeva 1 % po potezu. Zato nema propisane gornje granice: broj istraživača određuje nivo koji država može da održi.
- Ko zaostaje uči brže: 30 % po nivou razlike do najbolje države.

| Grana | Po nivou daje | Otvara | Proba |
|---|---|---|---|
| Industrija | 4 % više profita svih fabrika | | da |
| Računarstvo | 6 % više prihoda razvojnih kompanija | računarske kuće na nivou 3 | da |
| Gradnja | cijena infrastrukture i nove fabrike ÷ (1 + 4 % × nivo) | | ne |
| Energetika | pad poena fabrika, centara i kompanija ÷ (1 + 5 % × nivo) | energetski inženjering na nivou 2 | ne |
| Medicina | smrtnost ÷ (1 + 3 % × nivo) | farmaceutske laboratorije na nivou 3 | ne |
| Vojna tehnika | održavanje i modernizacija vojske ÷ (1 + 3 % × nivo) | vojnotehničke biroe na nivou 3 | ne |

Modeli oružja ostaju u rukama proizvođača oružja, koji imaju svoju tehnologiju (`backend/src/companies/technologyPolicy.js`). Sa šest grana isti broj istraživača daje niži nivo po grani, pa država mora da bira.

## 6. Razvojne kompanije

- Otvaraju se u gradu sa univerzitetom. Gradnja 100.000 EUR, svaka sljedeća u istom gradu 50 % skuplja.
- 5 mjesta za inženjere po nivou i nijedan radnik. Poen nivoa 300 EUR, pad 1,5 %, isti pragovi kao kod fabrike.
- Prihod jednog inženjera = **250 EUR × nivo kompanije^0,25 × nivo inženjera^0,75 × struka × perk × (1 + 6 % × računarstvo)**. Prihod ide državi, kao kod fabrike.
- Prazna kompanija ne donosi ništa, a i dalje propada.

**Zašto 250 EUR.** Traženo je da inženjer vrijedi oko 100 radnika. Sto fabričkih radnika sa porezom državi donese oko 250 EUR po potezu. Toliko donosi inženjer nivoa 1 u kompaniji nivoa 1. Da se računao samo profit od radnika (120 EUR), kompanija ne bi vratila ni cijenu školovanja, i u toj probi AI nije otvorio nijednu.

| Nivo kompanije | Mjesta | Inženjer nivoa 3 | Inženjer nivoa 6 | Inženjer nivoa 10 | Ulaganje se vrati |
|---|---|---|---|---|---|
| 1 | 5 | 570 EUR | 958 EUR | 1.406 EUR | za 21 poteza |
| 3 | 15 | 750 EUR | 1.261 EUR | 1.850 EUR | za 11 poteza |
| 5 | 25 | 852 EUR | 1.433 EUR | 2.102 EUR | za 13 poteza |
| 8 | 40 | 958 EUR | 1.612 EUR | 2.364 EUR | za 19 poteza |

Po potezu, bez perkova. Povrat je za punu kompaniju sa inženjerima nivoa 6, bez cijene školovanja. Sa školovanjem je 30–44 poteza, a fabrika se vraća za 16–18.

| Vrsta | Struka | Kad se otvara | Osnova |
|---|---|---|---|
| Projektni biro | gradnja | odmah | 250 EUR |
| Konstrukcioni biro | industrija | odmah | 250 EUR |
| Energetski inženjering | energetika | energetika 2 | 275 EUR |
| Farmaceutska laboratorija | medicina | medicina 3 | 300 EUR |
| Računarska kuća | računarstvo | računarstvo 3 | 325 EUR |
| Vojnotehnički biro | vojna tehnika | vojna tehnika 3 | 250 EUR, a modernizacija oružja je 1 % jeftinija po nivou |

U probi su sve vrste imale istu osnovu i otvarale se odmah. Ime „razvojna kompanija“ ih odvaja od proizvođača oružja.

## 7. Limit inženjera u fabrici

Fabrika prima **1 + nivo fabrike** inženjera.

| Nivo fabrike | Radnika | Mjesta | Svi zajedno donose | Posljednji donosi | 40. inženjer danas |
|---|---|---|---|---|---|
| 1 | 1.500 | 2 | 151 EUR | 73 EUR | 11 EUR |
| 3 | 3.750 | 4 | 1.347 EUR | 309 EUR | 45 EUR |
| 5 | 9.000 | 6 | 5.571 EUR | 804 EUR | 128 EUR |
| 8 | 22.500 | 9 | 21.711 EUR | 1.912 EUR | 360 EUR |
| 10 | 35.250 | 11 | 41.388 EUR | 2.811 EUR | 592 EUR |
| 12 | 51.000 | 13 | 69.804 EUR | 3.778 EUR | 891 EUR |

Po potezu, inženjeri nivoa 6, vještine podjednako raspoređene.

- U maloj fabrici inženjer vrijedi manje nego u kompaniji, u velikoj više. Zato država sa velikim fabrikama i država sa mnogo malih ne igraju isto.
- **Limit sam šteti.** Bez centara i kompanija prihod šest država 1967. pada za 13 %. Zato mora izaći zajedno sa njima.
- **Započete partije.** Ko je preko limita ostaje u fabrici još 8 poteza i radi kao danas. Poslije toga višak čeka novo mjesto. Niko ne gubi inženjere.

## 8. Održivost: šta pokazuje proba

**Mjerilo.** Ako država uloži cijeli godišnji prihod u najbolje što joj ministri prosvjete i industrije nude, koliko vrati posljednji EUR. Poredi se do 1988, jer u nekim partijama poslije toga izbije rat, a mjerač ne vodi bitke.

| Vrijednost posljednjeg EUR | 1950 | 1960 | 1970 | 1980 | 1988 |
|---|---|---|---|---|---|
| Danas | 0,19 | 0,17 | 0,16 | 0,14 | 0,15 |
| **Reforma** | 0,12 | 0,11 | 0,21 | 0,35 | 0,55 |

Do 1964. je sa reformom niža nego danas, jer se centri i kompanije tek grade.

| Godišnji rast prihoda | 1954–1960 | 1960–1968 | 1968–1978 | 1978–1988 |
|---|---|---|---|---|
| Danas | 4,1 % | 2,1 % | 1,2 % | 0,7 % |
| **Reforma** | 3,7 % | 4,2 % | 5,3 % | 5,3 % |

**Isti račun za jedan univerzitet.** Danas posljednji EUR u viši nivo univerziteta vrati 0,42 na nivou 8, 0,15 na nivou 11 i ništa poslije nivoa 20. Sa reformom vrati 0,7–1,0 na svakom nivou do 30, a korist od istraživanja tu još nije uračunata.

**Šta drži ravnotežu:**

- Mjesta u fabrici, centru i kompaniji zavise od nivoa, pa je uvijek izbor: viši nivo ili novo mjesto.
- Znanje zastarijeva, a nivoi propadaju. Dio novca uvijek ide na čuvanje.
- Kompanija bez inženjera ne donosi ništa, a školovanje košta. Brzina rasta zavisi od toga koliko ljudi država iškoluje.
- Sljedeći nivo je uvijek skuplji, ali inženjer, kompanija i tehnologija jedno drugom dižu vrijednost. Zato rast ne stane, a i ne eksplodira.
- Nigdje nema upisane gornje granice.

**Po državama 1987,** godišnji prihod u milionima EUR. To nije cilj, ali pokazuje ko ostaje iza.

| Država | Danas | Reforma | Od toga kompanije | Tehnologija (industrija) | Inženjera | U fabrikama | U centrima | U kompanijama |
|---|---|---|---|---|---|---|---|---|
| SFRJ | 22,0 | 51,0 | 31,6 | 9,6 | 1.903 | 328 | 419 | 1.101 |
| Rumunija | 21,6 | 66,8 | 43,8 | 9,5 | 2.587 | 296 | 338 | 1.946 |
| Grčka | 10,6 | 28,3 | 21,4 | 8,4 | 1.396 | 50 | 212 | 1.125 |
| Bugarska | 9,9 | 23,4 | 16,5 | 8,2 | 1.270 | 60 | 190 | 1.011 |
| Mađarska | 9,0 | 20,7 | 13,0 | 8,5 | 1.136 | 95 | 182 | 850 |
| Albanija | 1,5 | 1,9 | 0,1 | 4,8 | 52 | 11 | 6 | 27 |

**Kako su izabrani brojevi.** Rast je od 1967. do 1987.

| Osnova i perkovi | Rast godišnje | Posljednji EUR 1988. | Prihod od kompanija 1987. | Ocjena |
|---|---|---|---|---|
| Današnja igra | 1,0 % | 0,15 EUR | 0 % | plafon: ulaže se, a ne raste |
| 200 EUR, blaži perkovi | 3,9 % | 0,32 EUR | 52 % | najmirnije, fabrike najduže ostaju glavne |
| **250 EUR, blaži perkovi** | 5,3 % | 0,55 EUR | 66 % | **predlog** |
| 300 EUR, bez perkova | 5,0 % | 0,42 EUR | 65 % | isti tempo, ali bez izbora perkova |
| 300 EUR, blaži perkovi | 6,7 % | 0,72 EUR | 76 % | prebrzo |
| 300 EUR, jači perkovi | 8,1 % | 0,89 EUR | 84 % | prebrzo, kompanije progutaju ostalo |

Ranije kratke partije (do 1968) pokazale su još dvije stvari. Ako sve države plaćaju jednak broj poena za tehnologiju, dobiju samo SFRJ i Rumunija, pa prag zato zavisi od broja stanovnika. Limit 2 + nivo umjesto 1 + nivo gotovo ništa ne mijenja.

**Šta proba još ne rješava:**

- **Kompanije vremenom postanu glavne.** Donose 22 % prihoda 1967, a 66 % 1987. Ostale četiri grane tehnologije treba da vrate dio težine fabrikama i gradovima.
- **Albanija i dalje stoji.** Ima jedan univerzitet, pa 1987. ima prihod 1,9 miliona, a danas bi imala 1,5. Treba joj lakši početak ili učenje od susjeda.
- **Vojska nije mjerena.** Cijene oružja su stalne, a prihod raste, pa će države kasnije lakše kupovati. To treba provjeriti prije izdanja.
- **Posljednji EUR ni sa reformom ne vrati cijeli uloženi iznos.** Dobrih ulaganja uvijek ima, ali ne za cijeli budžet. Ostatak i dalje ide u vojsku, gradove i rezervu.

## 9. Šta se mijenja u radu ministara i premijera

Sistem ponuda i budžeta po vrijednosti ostaje (REQ-SW-1523–1527). Mijenja se samo ono bez čega AI ne bi znao koristiti centre i kompanije.

| Ko | Danas | Po novom | Promjena |
|---|---|---|---|
| Ministar prosvjete | Broji mjesta samo u fabrikama, i to 32 po svakoj bez obzira na nivo (`educationOffer.js`). Zato traži novac i kad diplomci nemaju gdje. | Broji stvarno slobodna mjesta u fabrikama, centrima i kompanijama. Nudi i nove centre i čuvanje tehnologije. Univerzitete usmjerava na struke kojih fali. | potrebno |
| Ministar industrije | Kad nema nezaposlenih, prestaje da nudi nove fabrike, pa njegova kasa ostaje bez posla. | Nudi razvojne kompanije, kojima radnici ne trebaju. U viši nivo fabrike računa i novo mjesto za inženjera. | potrebno |
| Premijer | Svakoj kasi daje novac po vrijednosti posljednjeg EUR. Inženjere i znanje ne raspoređuje. | Novac dijeli isto kao danas. Novo: presuđuje kome idu inženjeri i koju granu država razvija, po vrijednosti koju ministri prijave. | potrebno |
| Ministar odbrane | Nudi jačinu vojske po cijeni održavanja. | Kad se uvede vojna tehnika, prijavljuje koliko bi viši nivo uštedio vojsci. | uz granu |
| Ministar infrastrukture | Nudi uređenje gradova radi rođenih i uzima ono što drugi ne mogu korisno da potroše. | Račun ostaje isti. Kad se uvede gradnja, prijavljuje koliko bi viši nivo pojeftinio njegove radove. | uz granu |
| Unutrašnji poslovi | Ne ulaže u razvoj. | Kad se uvede medicina, prijavljuje koliko vrijedi manja smrtnost. | uz granu |
| Finansije i spoljni poslovi | Krediti se uzimaju za ulaganja koja vrijede bar 1,5 puta više. | Bez promjene. Centri i kompanije ulaze u isti račun. | ne treba |

**Nove odluke premijera:**

- **Raspored inženjera.** Industrija i prosvjeta traže iste ljude. Svaki ministar prijavi koliko bi inženjer donio na njegovom mjestu, a premijer ga daje boljem. Igrač to može promijeniti ili zaključati.
- **Izbor grane.** Ministri prijave koliko im vrijedi sljedeći nivo njihove grane. Centri idu na onu koja državi vrijedi najviše. Strategija vlade pomjera izbor, kao i kod budžeta.
- **Upozorenje na plafon.** U godišnjem izvještaju piše koliko vrijedi posljednji uloženi EUR. Kad iz godine u godinu pada, premijer to javi i traži novu granu ili novu vrstu kompanije, umjesto da novac tiho ode u uređenje gradova.
- **Mjerenje ispunjenih obećanja.** Vlada pamti šta je ministar obećao i šta je ostvario. Istraživanje se vraća tek poslije više godina, pa se centri mjere po poenima istraživanja, a ne po prihodu i ne zajedno sa diplomcima.
- **Izbor ministara.** Ministar se bira među inženjerima. Račun treba da oduzme ono što bi taj čovjek donio na svom mjestu. To najviše znači maloj državi: Albanija 1967. ima 35 inženjera, a 8 ih je u vladi.

## 10. Zahtjevi koje reforma dira

**Mijenjaju se:** REQ-SW-114 (prihod), 244, 245, 246, 247, 260 i 1479 (univerzitet, diplomci, vještine, tržište rada), 249, 250, 258 i 1448 (ekrani), 261 (indeks znanja), 309 (perk), 312, 314, 1523, 1526 i 1527 (ponude, budžet i pamćenje vlade), 308 (imenovanje ministara), 452, 522 i 553 (usmjerenje univerziteta), 512 i 1505 (konfederacija).

**Novi softverski zahtjevi:** radno mjesto i struka, perkovi sa radnog mjesta, naučni centar, tehnologija zemlje, razvojna kompanija, limit u fabrici i prelaz, tri ekrana i ponude ministara za centre i kompanije.

**Zahtjev visokog nivoa.** Nijedan sadašnji ne pominje naučne centre ni razvojne kompanije, a njih piše samo čovjek. Predlog teksta:

> **Inženjeri, nauka i razvojne kompanije.** Inženjer ima struku i radi u fabrici, naučnom centru, razvojnoj kompaniji ili vladi. Naučni centri pri univerzitetima dižu tehnologiju zemlje u više grana, a svaka ima svoj učinak. Razvojne kompanije zapošljavaju samo inženjere i donose prihod prema svom nivou i nivou inženjera. Broj inženjera u fabrici, centru i kompaniji zavisi od njihovog nivoa. Igrač bira gdje inženjeri rade, a AI države koriste ista pravila.

**Novi podaci:** tabele naučnih centara, razvojnih kompanija i tehnologije zemlje, a kod inženjera struka, radno mjesto, zaključano mjesto i perkovi. Postojeći inženjeri dobijaju struku ravnomjerno.

## 11. Plan

Svaki korak je zaseban tiket i zaseban PR sa svojim zahtjevima, dijagramima, ekranom, AI ponudom i mjerenjem. Koraci 2–4 izlaze u istom izdanju.

| # | Korak | Sadržaj | Rizik |
|---|---|---|---|
| 1 | Mjerač ekonomije | Skripta koja odigra iste partije i ispiše tabele sa ove stranice. | Mali rizik. Koristi se poslije svakog koraka. |
| 2 | Struka i radno mjesto | Inženjer dobija struku i jedno radno mjesto: fabrika, centar, kompanija ili vlada. Raspored ga šalje tamo gdje najviše vrijedi, a ti ga možeš premjestiti i zaključati. | Srednji rizik. Postojeći inženjeri dobijaju struku ravnomjerno. Učinak se još ne mijenja. |
| 3 | Naučni centri | Centri, tehnologija zemlje sa granama industrija i računarstvo, ponude ministra prosvjete, premijerov izbor grane, ekran tehnologije. | Srednji rizik, dvije nove tabele. |
| 4 | Razvojne kompanije i limit u fabrici | Projektni i konstrukcioni biro, ponude ministra industrije, premijerov raspored inženjera, limit 1 + nivo sa prelazom od 8 poteza. | Veliki rizik, jer mijenja prihod svih država. Limit ne smije izaći prije kompanija. |
| 5 | Perkovi | Perkovi na nivoima 5 i 8, izbor perka, prikaz šta radi, a šta miruje. | Srednji rizik. Jači perkovi ubrzavaju rast cijele ekonomije, pa se mjere odmah. |
| 6 | Premijer čuva od plafona | Vrijednost posljednjeg EUR u godišnjem izvještaju, upozorenje kad razvoj presuši, mjerenje obećanja centara po poenima i cijena odlaska inženjera u vladu. | Srednji rizik. Mjeri se cijelim partijama. |
| 7 | Ostale grane i kompanije | Gradnja, energetika, medicina i vojna tehnika, pa energetski inženjering, farmaceutska laboratorija, računarska kuća i vojnotehnički biro. | Srednji rizik. Jedna po jedna grana, svaka sa mjerenjem. |

Promjene ministara iz poglavlja 9 idu u isti korak sa mehanikom na koju se odnose. Bez njih AI ne bi znao koristiti centre i kompanije.

## 12. Ograničenja

- Mjeren je samo scenario Balkanika 1945 u kojem AI vodi sve države, po dvije partije. Razlike od nekoliko procenata po državi nisu dokaz.
- Poredi se do 1988. U većini partija poslije toga izbije rat, a mjerač ne vodi bitke, pa partija tu staje.
- Ostale četiri grane, polovina perkova i razlike među vrstama kompanija nisu isprobane, samo predložene.
- Prihod konfederacije u probi je išao saveznoj kasi. Plan je da kompanija pripada članici u čijem je gradu.
- U probi AI za kompanije i centre troši najviše 70 % kase svog ministra po potezu, pa bi igrač mogao brže.

## 13. Čeka odluku vlasnika

1. **Koliko brzo ekonomija treba da raste?** Ovo određuje osnova po inženjeru. Preporuka: 250 EUR, oko 5 % godišnje, slično stvarnom Balkanu tog doba. Sa 200 EUR raste oko 4 % i fabrike duže ostaju glavne. Preko 300 EUR prihod ubrzava previše.
2. **Limit u fabrici 1 + nivo ili 2 + nivo?** Preporuka: 1 + nivo. Jedno mjesto više gotovo ništa ne mijenja, pa je bolje pravilo koje se lakše pamti i jasnije tjera na izbor.
3. **Da li inženjer van struke radi 60 %?** Preporuka: da. Dovoljno da struka bude važna, a da mala država ipak popuni mjesta.
4. **Da li konfederacija ima jednu zajedničku tehnologiju?** Preporuka: da. Već ima zajedničko tržište inženjera. Centri i kompanije pripadaju članici u čijem su gradu. U probi je i prihod kompanija išao saveznoj kasi.
5. **Da li karijera ostaje 40 poteza?** Preporuka: da, za početak. Uz 80 poteza i upola manje diplomaca bilo bi manje ljudi, a svaki bi bio važniji. To nije isprobano.
6. **Hoćeš li dodati zahtjev visokog nivoa za ovo?** Nijedan sadašnji ne pominje naučne centre ni razvojne kompanije, a njih pišeš samo ti. Predlog teksta je u dokumentu, poglavlje 10.
