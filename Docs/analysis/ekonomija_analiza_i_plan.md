# Ekonomija: reforma oko inženjera

Tiket: [#1161](https://github.com/bagi002/ARMISKOP/issues/1161). Verzija koda: 2.31.0. Scenario mjerenja: Balkanika 1945 (`balkan-1950`).
Čitljivija verzija sa grafikonima i računicom koju možeš sam pomjerati: <https://bagi002.github.io/ARMISKOP/ekonomija/>.

Ovo je analiza i plan. Kod igre nije mijenjan. Odluke vlasnika od 2.1.2027. unesene su tiketom [#1177](https://github.com/bagi002/ARMISKOP/issues/1177) (poglavlje 13), a uz njih je dodat zahtjev visokog nivoa REQ-052.

**Važno za brojke.** Sva mjerenja u ovom dokumentu urađena su dok je inženjere raspoređivala država, po tome gdje joj najviše vrijede. Po odluci vlasnika inženjer posao bira sam. Da rast i popunjenost mjesta drže i tada, tek treba izmjeriti ([#1179](https://github.com/bagi002/ARMISKOP/issues/1179), [#1189](https://github.com/bagi002/ARMISKOP/issues/1189)). Brojke koje su dodate uz odluke (sklonost inženjera, mekani plafon, dodatne vrste kompanija) su predlozi i nisu mjerene.

## 1. Ukratko

Vlasnik je 2.1.2027. odbacio raniji plan (sopstveno stanovništvo, selo, infrastruktura i fabrike, trgovina, ratna šteta, vojna industrija, podjela države i naroda). Reforma se gradi samo oko četiri stavke:

1. **Inženjeri i perkovi.** Inženjer dobija struku, sam bira posao, a perkove zarađuje radom i sam ih bira.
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
- **Inženjere je u probi raspoređivala država:** slala ih je tamo gdje joj najviše vrijede. Sopstveni izbor posla nije mjeren.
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

**Perkovi.** Do tri po inženjeru. Inženjer perk bira sam, a igrač ga samo vidi. Perk radi samo u svojoj vrsti mjesta, a drugdje miruje.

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

**Kako bira perk** (predlog, [#1182](https://github.com/bagi002/ARMISKOP/issues/1182)). Na nivou 5 i 8 bira perk mjesta na kojem tada radi, prema tome koji mu tu više donosi i prema sklonosti. Nezaposlen, ministar i ambasador biraju kad se vrate na posao. Isti perk se ne uzima dvaput.

**Radno mjesto** ([#1179](https://github.com/bagi002/ARMISKOP/issues/1179)). Jedno po inženjeru: fabrika, naučni centar, razvojna kompanija, vlada ili ambasada. Posao bira sam, a država na njega ne utiče pojedinačno: gradi mjesta, diže im nivo i usmjerava univerzitete. Ministre i ambasadore i dalje imenuje država.

**Kako bira posao** (predlog, potvrđuje se mjerenjem). `privlačnost = zarada × napredovanje × sklonost`

- **Zarada** raste sa onim što bi baš on donio na tom mjestu, po istim formulama po kojima država dobija prihod. Služi samo za izbor i ne uvodi nov trošak.
- **Napredovanje** je 3 % po nivou mjesta.
- **Sklonost** ka praksi, nauci ili razvoju dobija se diplomom i vrijedi 20 % na odgovarajućem mjestu.

Posao mijenja poslije najmanje 4 poteza na mjestu, ako drugo vrijedi bar 30 % više, uz šansu `min(30 %, 20 % × (odnos − 1))`. Nezaposlen traži svakog poteza. Prvi bira inženjer višeg nivoa, a popunjeno mjesto se ne nudi. Kad mjesto izgubi nivo, višak po najnižem nivou traži novi posao.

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

Modeli oružja ostaju u rukama proizvođača oružja, koji imaju svoju tehnologiju (`backend/src/companies/technologyPolicy.js`). Sa šest grana isti broj istraživača daje niži nivo po grani, pa država mora da bira. Koristi grana treba ujednačiti ([#1185](https://github.com/bagi002/ARMISKOP/issues/1185)): po izmjerenim brojkama računarstvo je bar dvostruko jače od industrije, pa je prvi kandidat za ispravku 3–4 % umjesto 6 % po nivou. Vrste kompanija koje grane otvaraju na višim nivoima su u poglavlju 6.

**Mekani plafon** (odluka vlasnika). Na visokom nivou grana ide teško dalje, pa se istraživanje svodi skoro na održavanje. Zabrane nema. Predlog ([#1180](https://github.com/bagi002/ARMISKOP/issues/1180)): od nivoa 8 svaki sljedeći nivo je još 35 % skuplji od prethodnog, preko običnog rasta cijene. Koliko istraživača nivoa 6, u struci, samo čuva nivo u državi od 900.000 ljudi (račun po formuli, nije mjereno):

| Nivo grane | 6 | 8 | 10 | 12 | 14 |
|---|---|---|---|---|---|
| Bez plafona | 34 | 58 | 88 | 125 | 168 |
| Sa plafonom | 34 | 58 | 106 | 213 | 441 |

Na nivou 8 do 10 državi se zato više isplati druga grana nego ista.

**Ko odlučuje.** Država bira koju granu centar istražuje, a inženjeri sami odlučuju hoće li tamo raditi. Kad vlada vodi, granu bira premijer. Centri zato mogu ostati prazni i kad državi trebaju. Ako mjerenje to pokaže, prije bilo kakvog podsticaja za istraživače pita se vlasnik.

**Konfederacija** ima jednu zajedničku tehnologiju ([#1183](https://github.com/bagi002/ARMISKOP/issues/1183)). Predlog: pri izlasku članica nosi isti nivo svake grane, ne iste poene; pri ulasku zajednički nivo je prosjek prema broju stanovnika, ali nikad niži nego što je konfederacija imala. Centri i kompanije ostaju u gradu.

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

Vrsta je dvanaest ([#1186](https://github.com/bagi002/ARMISKOP/issues/1186)), i svaka se razlikuje po nečemu važnom, a ne samo po iznosu. Projektni i konstrukcioni biro ulaze u osnovnom koraku ([#1181](https://github.com/bagi002/ARMISKOP/issues/1181)).

| Vrsta | Struka | Kad se otvara | Osnova | Posebno |
|---|---|---|---|---|
| Projektni biro | gradnja | odmah | 250 EUR | |
| Konstrukcioni biro | industrija | odmah | 250 EUR | |
| Energetski inženjering | energetika | energetika 2 | 275 EUR | |
| Farmaceutska laboratorija | medicina | medicina 3 | 300 EUR | |
| Računarska kuća | računarstvo | računarstvo 3 | 325 EUR | |
| Vojnotehnički biro | vojna tehnika | vojna tehnika 3 | 250 EUR | modernizacija oružja 1 % jeftinija po nivou |
| Urbanistički zavod | gradnja | gradnja 4 | 200 EUR | infrastruktura grada sporije propada |
| Zavod za automatizaciju | industrija | industrija 5 | 225 EUR | fabrikama u gradu treba manje radnika |
| Zavod za medicinsku opremu | medicina | medicina 5 | 225 EUR | manja smrtnost u gradu |
| Telekomunikaciona kuća | računarstvo | računarstvo 5 | 300 EUR | ostale razvojne kompanije u gradu donose malo više |
| Institut za nuklearnu energetiku | energetika | energetika 6 | 350 EUR | dvostruko skuplje otvaranje |
| Zavod za raketnu tehniku | vojna tehnika | vojna tehnika 5 | 225 EUR | jeftiniji razvoj novog naoružanja |

Posebne koristi u gradu rastu sa nivoom kompanije, važe samo uz zaposlene inženjere i imaju gornju granicu. U probi su sve vrste imale osnovu 250 EUR i otvarale se odmah, pa su razlike među vrstama polazni predlog. Ime „razvojna kompanija“ ih odvaja od proizvođača oružja.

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
- **Započete partije.** Ko je preko limita ostaje u fabrici još 8 poteza i radi kao danas. Poslije toga višak sam traži novo mjesto. Niko ne gubi inženjere.

## 8. Održivost: šta pokazuje proba

**Kako čitati brojke.** U probi je inženjere raspoređivala država po vrijednosti, a ne oni sami.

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

Sistem ponuda i budžeta po vrijednosti ostaje (REQ-SW-1523–1527). Mijenja se samo ono bez čega AI ne bi znao koristiti centre i kompanije. Vlada odlučuje gdje će otvoriti mjesta, a ko će na njima raditi biraju inženjeri sami.

| Ko | Danas | Po novom | Promjena |
|---|---|---|---|
| Ministar prosvjete | Broji mjesta samo u fabrikama, i to 32 po svakoj bez obzira na nivo (`educationOffer.js`). Zato traži novac i kad diplomci nemaju gdje. | Broji stvarno slobodna mjesta u fabrikama, centrima i kompanijama. Nudi i nove centre i čuvanje tehnologije. Univerzitete usmjerava na struke kojih fali. | potrebno |
| Ministar industrije | Kad nema nezaposlenih, prestaje da nudi nove fabrike, pa njegova kasa ostaje bez posla. | Nudi razvojne kompanije, kojima radnici ne trebaju, i to onoliko mjesta koliko će inženjera stvarno doći. U viši nivo fabrike računa i novo mjesto za inženjera. | potrebno |
| Premijer | Svakoj kasi daje novac po vrijednosti posljednjeg EUR. Inženjere i znanje ne raspoređuje. | Novac dijeli isto kao danas. Novo: bira koju granu država razvija, po vrijednosti koju ministri prijave. Inženjere ne raspoređuje. | potrebno |
| Ministar odbrane | Nudi jačinu vojske po cijeni održavanja. | Kad se uvede vojna tehnika, prijavljuje koliko bi viši nivo uštedio vojsci. | uz granu |
| Ministar infrastrukture | Nudi uređenje gradova radi rođenih i uzima ono što drugi ne mogu korisno da potroše. | Račun ostaje isti. Kad se uvede gradnja, prijavljuje koliko bi viši nivo pojeftinio njegove radove. | uz granu |
| Unutrašnji poslovi | Ne ulaže u razvoj. | Kad se uvede medicina, prijavljuje koliko vrijedi manja smrtnost. | uz granu |
| Finansije i spoljni poslovi | Krediti se uzimaju za ulaganja koja vrijede bar 1,5 puta više. | Bez promjene. Centri i kompanije ulaze u isti račun. | ne treba |

**Nove odluke premijera:**

- **Izbor grane.** Ministri prijave koliko im vrijedi sljedeći nivo njihove grane. Centri idu na onu koja državi vrijedi najviše. U tu vrijednost ulazi i cijena mekog plafona. Strategija vlade pomjera izbor, kao i kod budžeta.
- **Upozorenje na plafon.** U godišnjem izvještaju piše koliko vrijedi posljednji uloženi EUR. Kad iz godine u godinu pada, ili dobrih ponuda nema za bar polovinu budžeta za razvoj, premijer to javi i kaže šta fali: nova grana, nova vrsta kompanije ili više inženjera, umjesto da novac tiho ode u uređenje gradova.
- **Prazna mjesta.** Kad centri ili kompanije stoje prazni, ministri nude više školovanja, a ne još praznih mjesta.
- **Mjerenje ispunjenih obećanja.** Vlada pamti šta je ministar obećao i šta je ostvario. Istraživanje se vraća tek poslije više godina, pa se centri mjere po poenima istraživanja, a ne po prihodu i ne zajedno sa diplomcima.
- **Izbor ministara.** Ministar se bira među inženjerima. Račun treba da oduzme ono što bi taj čovjek donio na svom mjestu. To najviše znači maloj državi: Albanija 1967. ima 35 inženjera, a 8 ih je u vladi.

## 10. Zahtjevi koje reforma dira

**Mijenjaju se:** REQ-SW-114 (prihod), 244, 245, 246, 247, 260 i 1479 (univerzitet, diplomci, vještine, tržište rada), 249, 250, 258 i 1448 (ekrani), 261 (indeks znanja), 309 (perk), 312, 314, 1523, 1526 i 1527 (ponude, budžet i pamćenje vlade), 308 (imenovanje ministara), 452, 522 i 553 (usmjerenje univerziteta), 512 i 1505 (konfederacija).

**Novi softverski zahtjevi:** struka i izbor posla, perkovi koje inženjer bira, naučni centar, tehnologija zemlje, razvojna kompanija, limit u fabrici i prelaz, tri ekrana i ponude ministara za centre i kompanije.

**Zahtjev visokog nivoa** je dodat kao REQ-052 u `Docs/requirements/high_level_requirements.yaml` (status Draft). Novi softverski zahtjevi ga navode u polju `refines`. Pišu ih tiketi koji implementiraju pravila.

**Novi podaci:** tabele naučnih centara, razvojnih kompanija i tehnologije zemlje, a kod inženjera struka, sklonost, radno mjesto i perkovi. Postojeći inženjeri dobijaju struku i sklonost ravnomjerno.

## 11. Plan

Svaki korak je zaseban tiket i zaseban PR sa svojim zahtjevima, dijagramima, ekranom, AI ponudom i mjerenjem. Zajednički tiket je [#1161](https://github.com/bagi002/ARMISKOP/issues/1161). Koraci 4–6 izlaze u istom izdanju.

| # | Tiket | Korak | Sadržaj | Poslije | Rizik |
|---|---|---|---|---|---|
| 1 | [#1178](https://github.com/bagi002/ARMISKOP/issues/1178) | Mjerač ekonomije | Skripta koja odigra iste partije i ispiše tabele iz ovog dokumenta. | može odmah | Mali. Koristi se poslije svakog koraka. |
| 2 | [#1187](https://github.com/bagi002/ARMISKOP/issues/1187) | Stranica grada | Preuređenje stranice, da centri i kompanije imaju mjesto. | može odmah | Srednji: nijedna funkcija se ne smije izgubiti. |
| 3 | [#1179](https://github.com/bagi002/ARMISKOP/issues/1179) | Inženjeri sami biraju posao | Struka, sklonost i jedno radno mjesto po inženjeru. Igrač ga ne raspoređuje. | #1177, #1178 | Srednji. Niko ne gubi posao zbog prelaska. |
| 4 | [#1180](https://github.com/bagi002/ARMISKOP/issues/1180) | Naučni centri | Centri, grane industrija i računarstvo, mekani plafon, ponude ministra prosvjete. | #1179 | Srednji, nove tabele. |
| 5 | [#1181](https://github.com/bagi002/ARMISKOP/issues/1181) | Razvojne kompanije i limit | Projektni i konstrukcioni biro, ponude ministra industrije, limit 1 + nivo sa prelazom od 8 poteza. | #1179 | Veliki, jer mijenja prihod svih država. Limit ne smije izaći prije kompanija. |
| 6 | [#1183](https://github.com/bagi002/ARMISKOP/issues/1183) | Konfederacija | Zajednička tehnologija i pravila za ulazak i izlazak članice. | #1180, #1181 | Srednji: izlazak ne smije donijeti dobit. |
| 7 | [#1182](https://github.com/bagi002/ARMISKOP/issues/1182) | Perkovi | Perkovi na nivoima 5 i 8, koje inženjer sam bira. | #1180, #1181 | Srednji. Jači perkovi ubrzavaju rast cijele ekonomije. |
| 8 | [#1184](https://github.com/bagi002/ARMISKOP/issues/1184) | Premijer čuva od plafona | Vrijednost posljednjeg EUR u izvještaju, upozorenje, mjerenje obećanja, cijena odlaska inženjera u vladu. | #1180, #1181 | Srednji. Mjeri se cijelim partijama. |
| 9 | [#1185](https://github.com/bagi002/ARMISKOP/issues/1185) | Svih šest grana | Gradnja, energetika, medicina i vojna tehnika, sa ujednačenim koristima. | #1180, #1181 | Srednji. Jedna po jedna grana, svaka sa mjerenjem. |
| 10 | [#1186](https://github.com/bagi002/ARMISKOP/issues/1186) | Vrste kompanija | Ostalih deset vrsta, ukupno dvanaest u jednom katalogu. | #1181, #1185 | Srednji. Nijedna vrsta ne smije prevladati. |
| 11 | [#1188](https://github.com/bagi002/ARMISKOP/issues/1188) | Ekrani | Nauka, inženjeri i razvojne kompanije. | #1180–#1182 | Mali. |
| 12 | [#1189](https://github.com/bagi002/ARMISKOP/issues/1189) | Završno mjerenje | Zajedničko mjerenje i balans prije izdanja. | svi prethodni | Brojke pregleda vlasnik. |

Promjene ministara iz poglavlja 9 idu u isti korak sa mehanikom na koju se odnose. Bez njih AI ne bi znao koristiti centre i kompanije.

## 12. Ograničenja

- Mjeren je samo scenario Balkanika 1945 u kojem AI vodi sve države, po dvije partije. Razlike od nekoliko procenata po državi nisu dokaz.
- Poredi se do 1988. U većini partija poslije toga izbije rat, a mjerač ne vodi bitke, pa partija tu staje.
- Ostale četiri grane, polovina perkova i razlike među vrstama kompanija nisu isprobane, samo predložene.
- Inženjere je u probi raspoređivala država. Sopstveni izbor posla, mekani plafon i dodatne vrste kompanija nisu mjereni.
- Prihod konfederacije u probi je išao saveznoj kasi. Plan je da kompanija pripada članici u čijem je gradu.
- U probi AI za kompanije i centre troši najviše 70 % kase svog ministra po potezu, pa bi igrač mogao brže.

## 13. Donesene odluke

Odluke vlasnika od 2.1.2027:

| Pitanje | Odluka |
|---|---|
| Ko bira posao i perkove | Inženjer sam. Država na njega ne utiče pojedinačno. |
| Brzina rasta | Kao u analizi, oko 5 % godišnje. To je orijentir, ne propisan iznos: ratovi i ostalo smiju da ga pomjere. |
| Tehnologija | Šest grana, uz provjeru da su koristi ujednačene. Na visokom nivou mekani plafon. |
| Vrste razvojnih kompanija | Može ih biti i više od šest. Plan ih ima dvanaest. |
| Limit u fabrici | 1 + nivo |
| Inženjer van struke | radi 60 % |
| Tehnologija konfederacije | zajednička, uz pravilo za ulazak i izlazak članice |
| Karijera | ostaje 40 poteza |
| Zahtjevi visokog nivoa | agent ih smije dodavati i mijenjati za ovu reformu |
| Stranica grada | preuređuje se kao zaseban tiket (#1187) |

## Dopuna: vrijednost šest grana (#1185, 2.1.2027)

Po odluci vlasnika grane su ujednačene računski, iz snimaka ranijih partija (sjemena 1 i 2), bez novog mjerenja partijom.
Konačna korekcija je u #1189. Vrijednost je EUR po potezu koje donosi sljedeći nivo (`tools/mjerac-ekonomije/grane.mjs`).

Učinci po nivou: industrija +3,5 %, računarstvo +3,5 %, gradnja ÷ 3,5 %, energetika ÷ 12 %, medicina ÷ 4 % (spašen stanovnik
se računa 80 poteza), vojna tehnika ÷ 3 %. Mekani plafon nije mijenjan.

Sjeme 1 (preračunato novim učincima, uz nivoe iz snimka):

| Godina | Država | Industrija | Računarstvo | Gradnja | Energetika | Medicina | Vojna tehnika |
|---|---|---:|---:|---:|---:|---:|---:|
| 1955 | Albanija | 4784 | 0 | 8104 | 3945 | 5538 | 753 |
| 1955 | Mađarska | 23185 | 0 | 25392 | 16840 | 22807 | 903 |
| 1955 | Jugoslavija | 51983 | 0 | 78047 | 46302 | 59165 | 1176 |
| 1970 | Albanija | 5392 | 0 | 5468 | 5192 | 6172 | 2628 |
| 1970 | Mađarska | 40667 | 4376 | 14652 | 21879 | 30249 | 2969 |
| 1970 | Jugoslavija | 91134 | 413 | 64984 | 60213 | 78223 | 5484 |
| 1974 | Albanija | 5820 | 0 | 6341 | 4413 | 5980 | 2284 |
| 1974 | Rumunija | 89988 | 50949 | 65810 | 58493 | 76579 | 4711 |

- Najbolja grana je do dva puta veća od srednje u 44 od 48 slučajeva (država i godina, dva sjemena); najgore 2,4 (Mađarska).
- Najbolja bude industrija, gradnja, medicina ili energetika.
- Vrijednosti za 1985. nisu računate. Računarstvo i vojna tehnika nigdje nisu najbolji izbor.
