# AI vlada: analiza i plan refaktorisanja

Tiket: [#1159](https://github.com/bagi002/ARMISKOP/issues/1159). Verzija koda: 2.30.2. Scenario mjerenja: Balkanika 1945 (`balkan-1950`).
Čitljivija verzija sa grafikonima: <https://bagi002.github.io/ARMISKOP/ai-vlada/>.

Ovo je analiza i plan. Kod igre, zahtjevi i dijagrami se mijenjaju u tiketima navedenim u poglavlju 13.

**Provedeno 1. 1. 2027.** Vlasnik je odgovorio na sva pitanja i odobrio izmjene (poglavlje 12). Nova vlada i reforma vojske su napisane i čekaju pregled. Šta je urađeno i kako igra sada radi piše u poglavlju 13. Poglavlja 1–11 opisuju stanje prije izmjena i probu na osnovu koje je odlučeno.

> **Ispravka mjerenja.** Poslije ove analize je nađena greška koja SFRJ briše 45–49 % saveznih ulaganja ([#1161](https://github.com/bagi002/ARMISKOP/issues/1161), `Docs/analysis/ekonomija_analiza_i_plan.md`, poglavlje 4). Sve brojke za SFRJ u poglavljima 3, 5 i 9 mjerene su sa njom, pa i dio njenog ponašanja (visoka nezaposlenost, mnogo malih fabrika, velika ulaganja u infrastrukturu) dolazi od nje. Ispravka je prvi korak izvedbe, a mjerenja se poslije nje ponavljaju.

## 1. Ukratko

**Zašto Albanija 1968. daje oko 60 % na vojsku.** Ne zato što je ugrožena. U sve tri izmjerene partije imala je dobre odnose i sa SFRJ (oko +40) i sa Grčkom (oko +50). Ministar odbrane traži vojsku prema prosječnoj snazi susjeda, bez obzira na odnose i na to koliko država zarađuje. Mala država tako dobija isti cilj kao države sa pet do četrnaest puta većim prihodom, a premijer nema podatak na osnovu kojeg bi je odbio.

**Zašto drugi nisu jurili SFRJ koja je bila 35 % jača.** Zato što premijer susjeda SFRJ i ne vidi. On gleda vojsku pojedinih republika (u mjerenju 0–515 poena), a ne savezne države (25.760 poena). Isto tako, premijer SFRJ ne vidi nijednog susjeda.

**Šta je pravi problem vlade.** Premijer uglavnom ne bira. U Bugarskoj, Grčkoj i Mađarskoj zbir svih zahtjeva je oko 40–50 % prihoda u svih 100 % ciklusa. Svako dobije što traži, a ostatak ide ministarstvima koja ga nisu tražila. Tako Rumunija od 1963. do 1968. daje oko 80 % na obrazovanje, a prihod joj raste četiri puta sporije nego u prethodnih šest godina.

**Šta se predlaže.** Svaki ministar premijeru daje izvještaj i ponudu: koliko novca, šta se za to dobija, koliko je hitno i šta se gubi ako bude odbijen. Sve ponude su u istoj mjeri (koliko EUR prihoda države donose ili čuvaju), pa ih premijer može uporediti. Novac daje redom onome kod koga najviše vrijedi. **Nijedna kasa nema propisan udio, ni najmanji ni najveći.**

**Da li to radi.** Isprobano je u izdvojenoj kopiji igre, istim pravilima rata koja igra već ima:

| Albanija, prosječan dio prihoda za vojsku | 1945–50 | 1951–56 | 1957–62 | 1963–67 |
|---|---|---|---|---|
| Danas, dobri odnosi sa SFRJ i Grčkom | 21 % | 30 % | 62 % | 61 % |
| Danas, užasni odnosi sa obje | 21 % | 32 % | 66 % | 70 % |
| Nova logika, dobri odnosi | 14 % | 4 % | 16 % | 25 % |
| Nova logika, užasni odnosi | 45 % | 64 % | 72 % | 64 % |

Nova logika pravi trku samo kad za nju ima razloga, ali proba nije gotovo rješenje: ne zna šta bi sa viškom novca i pokreće trku za stanovnike. Nalazi su u poglavlju 9.3, a plan ih rješava prije nego što nova logika zamijeni staru.

## 2. Kako je mjereno

- Tri cijele partije od po 100 poteza (1945–1970) u kojima AI vodi sve države, sadašnjim kodom.
- Tri partije sa probnom logikom (prirodni odnosi; Albanija u užasnim odnosima; Rumunija u lošim odnosima) i jedna kontrolna sa sadašnjim kodom i užasnim odnosima Albanije. Svaka ima 92 poteza, a porede se do 91. poteza (1967).
- Pojedinačni slučajevi na snimku partije iz 1969. godine, kroz isti kod kojim premijer u igri pravi budžet.
- Sve je rađeno proračunom bez servera, u kopiji izvan projekta. Aplikacija nije pokretana.
- „BDP“ u igri je prihod države po potezu. Kad piše godišnji, to je zbir četiri poteza.

Ograničenja mjerenja su u poglavlju 11.

## 3. Kako vlada radi danas

Jedan potez je tromjesečje, a budžet se pravi svaka četiri poteza ili vanredno (rat, pad glavnog grada, UN mjere, manjak u kasi).

| Red | Ko | Šta radi |
|---|---|---|
| 1 | Industrija, infrastruktura, obrazovanje | troše svoje kase, još u obračunu poteza |
| 2 | Unutrašnji poslovi | bira nasljednika premijera ako je mjesto prazno |
| 3 | Premijer | imenovanja, profil, podešavanje ministara, **budžet** |
| 4 | Finansije | prenosi, otplata, krediti |
| 5 | Odbrana i generali | podjela vojnog budžeta, nabavka, raspored |
| 6 | Premijer | rat i mir |
| 7 | **Spoljni poslovi**, unutrašnji poslovi | ugovori, pomoć, UN, okupirani gradovi |

Redoslijed je zapisan u `backend/src/services/aiTurnPhasesService.js`. Ministar spoljnih poslova radi **poslije** budžeta i premijeru ne daje nikakav izvještaj.

### Šta su ministri tražili, a šta dobili

Procenat prihoda, prosjek tri partije, 1957–1969. Zapis je traženo / dobijeno.

| Država | Vojska | Obrazovanje | Industrija | Infrastruktura | Zbir zahtjeva | Svi zahtjevi stanu u prihod |
|---|---|---|---|---|---|---|
| Jugoslavija | 13 / 16 | 12 / 20 | 65 / 37 | 24 / 25 | 114 % | u 42 % ciklusa |
| Bugarska | 9 / 11 | 27 / 60 | 8 / 16 | 4 / 12 | 49 % | uvijek |
| Grčka | 8 / 9 | 22 / 59 | 9 / 20 | 4 / 11 | 42 % | uvijek |
| Albanija | 67 / 62 | 10 / 13 | 10 / 11 | 6 / 13 | 95 % | u 62 % ciklusa |
| Rumunija | 5 / 7 | 54 / 70 | 5 / 15 | 4 / 7 | 69 % | u 98 % ciklusa |
| Mađarska | 11 / 14 | 24 / 56 | 8 / 17 | 3 / 11 | 48 % | uvijek |

Spoljni poslovi dobijaju oko 1 % svuda.

### Šta je taj novac donio

Potrošnja po ministarstvima i rast godišnjeg BDP-a za šest godina, prosjek tri partije, u milionima EUR.

| Država i period | Najveća stavka | Rast godišnjeg BDP-a |
|---|---|---|
| Rumunija 1945–1950 | industrija 30,9 (65 %) | +7,94 |
| Rumunija 1957–1962 | obrazovanje 84,6 (73 %) | +5,72 |
| Rumunija 1963–1968 | obrazovanje 112,2 (81 %) | +1,39 |
| Bugarska 1963–1968 | obrazovanje 36,2 (70 %) | +1,16 |
| Grčka 1963–1968 | obrazovanje 37,9 (69 %) | +1,46 |
| Albanija 1957–1962 | vojska 5,4 (62 %) | +0,03 |
| Albanija 1963–1968 | vojska 5,5 (60 %) | +0,07 |
| Jugoslavija 1951–1956 | industrija 31,0 (56 %) | +0,47 |

U Rumuniji su inženjeri već na 95–98 % najvećeg mogućeg učinka u fabrikama, a vlada i dalje daje najviše novca za nove. U Jugoslaviji je isti učinak na 2–9 %, jer se inženjeri dijele na 172 fabrike. Da li bi se negdje novo ulaganje u obrazovanje isplatilo, niko u vladi ne računa. Po uprošćenom računu iz probe 1969. se ne isplati ni u jednoj državi (vidi 9.3).

## 4. Premijer danas

Premijer sabira želje ministara. Ako sve stanu u prihod, svako dobije cijelu želju, a ostatak se dijeli civilnim ministarstvima po težini profila. Težine odlučuju tek kad želje pređu prihod.

| Šta ne valja | Gdje | Posljedica |
|---|---|---|
| Ostatak ide ministarstvima koja ga nisu tražila | `shared/government/budgetCyclePlanner.js`, `splitByNeed` | Rumunija: obrazovanje traži 54 %, dobija 70 % |
| Želja je samo iznos, bez koristi | `budgetProposalService.js`, `ministryDesire` | nema po čemu da se uporede vojska i fabrika |
| Želja je ograničena na trostruki sadašnji priliv | `DESIRED_CAP_FACTOR = 3`, `DESIRED_FLOOR_SHARE = 0.25` | mali ministar ne može da traži velik projekat |
| Broji se samo najjači neprijateljski susjed | `budgetSituationPolicy.js`, `resolvePeaceThreat` | loši odnosi sa dva susjeda vrijede isto kao sa jednim |
| Opasnost mijenja želju samo od 0,9 do 1,4 puta | isto | užasni odnosi jedva pomjere budžet |
| Konfederacija nije susjed | `militaryBudgetDesire.js:15`, `peaceThreat` | vidi se vojska republike, ne savezne države |
| Konfederacija nema susjeda | isto, `world.neighborsOf(world.stateId)` | premijer SFRJ nikad ne vidi prijetnju |
| Nema vanrednog budžeta kad se odnosi pokvare ili susjed naoruža | `budgetTriggerPolicy.js` | reakcija kasni do sljedećeg ciklusa |
| Profil se mijenja samo zbog rata i izgubljenih gradova | `premierCabinetService.js`, `planPremierStrategy` | mirnodopska politika je ista decenijama |

### Tvoji slučajevi kroz sadašnji kod

Snimak partije, 1969. Procenat prihoda za vojsku.

| Slučaj | Faktor prijetnje | Vojska dobija |
|---|---|---|
| Rumunija dobra sa SFRJ i Bugarskom | 0,90 | 8 % |
| Rumunija loša sa SFRJ, dobra sa Bugarskom | 0,90 | 8 % |
| Rumunija loša sa SFRJ i Bugarskom | 0,96 | 8 % |
| Albanija dobra sa SFRJ i Grčkom | 0,90 | 64 % |
| Albanija loša sa SFRJ, dobra sa Grčkom | 0,90 | 64 % |
| Albanija u užasnim odnosima sa obje | 1,03 | 68 % |

Odnosi, dakle, danas gotovo ne utiču na budžet. Rumunija u sva tri slučaja daje isto. Albanija daje mnogo i kad je sa svima dobra.

## 5. Ministri danas

### 5.1 Odbrana

**Radi:** osniva vojske, imenuje generale, dijeli vojni budžet, gradi baze.
**Traži:** popunu i rast koje su izračunali generali, u EUR.
**Izvještava:** ništa o tome koliko je država ugrožena.

Greške:

- Cilj snage je najmanje pola prosječne snage susjeda (`shared/military/armsRacePolicy.js`, `NEIGHBOR_PARITY_SHARE = 0.5`) i ne zavisi od odnosa ni od prihoda. Zato Albanija ima cilj od 7.300 poena na milion EUR BDP-a, a ostali 1.190–1.440.
- Zaostatak u jednoj vrsti oružja planira cijele jedinice drugih vrsta (`generalForceMix.js`).
- Nema dugoročnog cilja, na primjer „za deset godina prestići SFRJ“.
- Nikad ne nudi manju vojsku ili rezervu, iako rezerva košta pet puta manje. Albaniji samo održavanje uzima oko 28 % prihoda.
- Generali konfederaciju vide kao jednu silu, a premijer ne. Dva dijela iste vlade rade sa različitom slikom.

### 5.2 Spoljni poslovi

**Radi:** ugovore, pomoć, UN, konfederaciju, saglasnosti.
**Traži:** oko 1 % prihoda, po zadatim udjelima (pomoć 2 % po državi, UN 3 %, egzil 5 %).
**Izvještava:** ništa.

Greške:

- Radi poslije budžeta, pa premijer ne zna kakvi su odnosi ni kuda idu.
- Savez traži odnos 75 (`foreignOptions.js:13`). Odnosi se sa dva ugovora ustale oko +40 do +50. U tri partije od po 100 poteza nije sklopljen **nijedan savez**.
- Pomoć šalje prema odnosu, a ne prema tome ko je opasan.
- Ne kaže da bi popravljanje odnosa bilo jeftinije od naoružavanja. Za Albaniju to bi bilo najvažnije pitanje.
- SFRJ nema susjede ni za ovog ministra. U tri partije je poslala ukupno jednu pomoć, a ostale države od 33 do 61 po partiji.

### 5.3 Industrija

**Radi:** čuva, diže i gradi fabrike. Povraćaj računa dobro.
**Traži:** zbir projekata koje bi izveo.
**Izvještava:** iznos i ciljeve, bez povraćaja, iako ga već izračuna.

Greške:

- Kad nezaposlenost padne na 3–5 %, svi ciljevi rasta se gase (`industryMinisterPlanner.js`, `CAPACITY_GOALS`). Gase se i oni koji se i dalje isplate. Pri punoj zaposlenosti viši nivo se isplati rijetko, jer održavanje raste brže od zarade po radniku (#1161), pa to mora da se računa za svaku fabriku posebno.
- Neiskorišten novac tada sam prelazi obrazovanju (`ministerIdleTransfer.js`), bez premijera.

### 5.4 Obrazovanje

**Radi:** gradi i diže univerzitete, usmjerava struke.
**Traži:** sve što može da potroši.
**Izvještava:** iznos.

Greške:

- Bira najviše diplomaca po EUR, a ne provjerava da li ih fabrike mogu iskoristiti. Učinak inženjera se zasiti, pa svaki sljedeći vrijedi manje.
- Ne računa da svaki univerzitet traži 2.500 EUR po potezu i još 1.500 po nivou, trajno. Rumuniji to uzima 13 % prihoda.
- Skuplja ostatke svih drugih.

### 5.5 Infrastruktura

**Radi:** čuva i diže nivo gradova.
**Traži:** iznos do granice 150.
**Izvještava:** iznos.

Greške:

- Rođeni se dijele iz zajedničkog svjetskog fonda, pa država dobija stanovnike samo ako ih drugi izgube. Ministar to ne kaže premijeru.
- Granica 120/150 je fiksna (`infrastructureCeilingPolicy.js`). Trebalo bi da je određuje isplativost u tom trenutku.
- Ne pita da li za nove stanovnike ima posla.

### 5.6 Finansije

**Radi:** predviđa prihod, prenosi, otplaćuje, zadužuje i pozajmljuje.
**Izvještava:** samo trend prihoda.

Greške:

- Premijer ne dobija podatak koliko novca stoji, kolike su kamate ni da li država može da izdrži trošak.
- Na kraju partija neiskorišteno stoji od 6 % (Rumunija) do 35 % (Albanija) godišnjeg BDP-a. U posljednjih dvadesetak poteza novac je pozajmljen u 1 % prilika.
- Ne kaže koliko vrijedi EUR koji se ne potroši. Bez toga premijer mora potrošiti sve.

### 5.7 Unutrašnji poslovi

**Radi:** nasljednik premijera, okupirani gradovi, ustanak.
**Izvještava:** ništa. Rizik ustanka ili otcjepljenja ne ulazi u budžet, osim posebnim pravilom za konfederacije.

## 6. Preklapanja i rupe

| Oblast | Danas | Treba |
|---|---|---|
| Procjena susjeda | računaju je odvojeno generali, budžet i odluka o ratu | jedna, iz spoljnih poslova, koriste je svi |
| Višak novca | dijele ga premijer, prenos industrije i ministar finansija | odlučuje premijer, uz procjenu finansija |
| Radna snaga | industrija i premijer je mjere svako za sebe | jedan zajednički podatak za industriju, obrazovanje i infrastrukturu |
| Opasnost po državu | niko je ne iskazuje brojem | vjerovatnoća napada po susjedu i ukupno |
| Dugoročni ciljevi | nacionalni ciljevi postoje, budžet ih jedva osjeti | cilj je ponuda ministra sa cijenom i rokom |
| Odbijeni zahtjevi | ne pamte se | ministar u sljedećem ciklusu kaže šta je odbijanje koštalo |

## 7. Razlike po vrsti države

| Država | Šta je danas posebno | Šta plan mora čuvati |
|---|---|---|
| Mala (Albanija, Grčka) | isti cilj vojske kao velika | cilj proizlazi iz opasnosti i iz onoga što može platiti |
| Velika (Rumunija, SFRJ) | brzo zasiti obrazovanje i infrastrukturu | višak novca otvara prostor za cilj ili pomoć, a ne za prosipanje |
| Konfederacija | troši doprinos članica, čuva vojni budžet kad prihod padne | susjed je cijela konfederacija i ona ima susjede |
| Članica | prati preporuku konfederacije koliko želi | njena odbrana računa i vojsku konfederacije |
| Država u ratu | vojska dobija 1,35 puta veću želju | opasnost je već ogromna, pa je isti račun vodi u naoružanje |
| Egzil i ustanička vlada | skoro sve u vojsku | ostaje posebno pravilo |
| Igrač sa isključenim ministrima | odlučuje sam | ništa se ne mijenja bez njegovog mandata |
| Igrač sa uključenim premijerom | budžet pravi AI, ali se može zaključati | isto, uz vidljive razloge odluke |

## 8. Kako bi vlada trebalo da radi

### 8.1 Tok odluke

1. **Spoljni poslovi** procjenjuju svakog susjeda.
2. **Finansije** kažu koliko novca ima, koliko je obavezno i koliko vrijedi EUR ostavljen u rezervi.
3. **Odbrana, industrija, obrazovanje, infrastruktura, unutrašnji i spoljni poslovi** daju ponude.
4. **Premijer** poredi ponude i pravi budžet. Bilježi razlog za svaku odbijenu.
5. **Ministri** izvršavaju ono što je odobreno, istim redom kojim su ponudili.
6. Sljedeći ciklus počinje poređenjem: šta je obećano, a šta se desilo.

### 8.2 Šta svaka ponuda sadrži

| Polje | Primjer |
|---|---|
| Šta | dvije nove fabrike u Draču |
| Cijena po ciklusu i trajna cijena | 180.000 EUR, zatim 2.000 EUR po potezu |
| Korist | +5.100 EUR po potezu |
| Kada počinje | za 1 potez |
| Sigurnost procjene | visoka |
| Šta se gubi ako se odbije | 600 ljudi ostaje bez posla |
| Vrijednost po EUR | 2,3 |

Vrijednost po EUR je ono što premijer poredi. Ministar šalje više ponuda, od najkorisnije do najmanje korisne, pa premijer može prihvatiti samo dio.

### 8.3 Kako svaki ministar računa svoju korist

| Ministar | Korist |
|---|---|
| Industrija | dodatni prihod po potezu minus trajno održavanje, sa stvarnim brojem slobodnih radnika |
| Obrazovanje | koliko još jedan inženjer donosi fabrikama koje država ima, minus održavanje univerziteta |
| Infrastruktura | dodatni stanovnici puta prihod koji donosi stanovnik koji ima posao |
| Odbrana | koliko se smanjuje očekivani gubitak od rata, plus vrijednost dugoročnog cilja |
| Spoljni poslovi | isto smanjenje opasnosti, ali kroz odnose, ugovore, pomoć i saveze |
| Unutrašnji poslovi | smanjenje rizika ustanka ili otcjepljenja |
| Finansije | vrijednost rezerve, kamata i otplate; to je mjera sa kojom se svi porede |

### 8.4 Procjena susjeda

Ministar spoljnih poslova za svakog susjeda (konfederacija je jedan susjed) daje:

- odnos i kuda ide, ugovore, saveze, sporne gradove;
- **vjerovatnoću napada na nas**, izračunatu istim pravilom po kojem taj susjed odlučuje o ratu (`computeWarTension`, `resolveWarChance`);
- koliko brzo jača: računa se snaga koju će imati sljedećeg ciklusa, a ne samo današnja;
- ko bi mu se pridružio.

Opasnosti se sabiraju, a susjed u lošim odnosima vjerovatno koristi priliku dok se branimo od drugog. Zato „Rumunija loša sa SFRJ, dobra sa Bugarskom“ i „loša sa obje“ više ne moraju biti isti slučaj. Koliko se razlikuju zavisi od toga koliko je drugi susjed zaista opasan. Bugarska je znatno slabija od Rumunije, pa sama dodaje malo; Grčka Albaniji dodaje mnogo.

Ovo koristi igrina postojeća pravila rata, pa je opasnost koju ministar javlja ona koja u igri zaista postoji.

### 8.5 Odbrana

Očekivani gubitak = vjerovatnoća napada × vjerovatnoća poraza × ono što bi se izgubilo. Ponuda vrijedi onoliko koliko smanjuje taj gubitak. Iz toga samo od sebe slijedi:

- bez neprijatelja ponuda ne vrijedi gotovo ništa i država ne juri nikoga;
- sa dva neprijatelja ponuda može vrijediti više od svake fabrike, pa vojska uzima i većinu budžeta;
- kad je država već dovoljno jaka, sljedeći tenk vrijedi manje i naoružavanje se samo smiri.

Dodaju se još dvije vrste ponuda:

- **Dugoročni cilj**, na primjer „prestići SFRJ do 1970“, sa cijenom po ciklusu i rokom. Vrijednost zavisi od suparništva, nacionalnih ciljeva i profila vlade. Bogata država kojoj je ostalo malo isplativih ulaganja lakše će je prihvatiti od siromašne.
- **Manja vojska:** prebaciti dio u rezervu dok je mir. Albaniji bi to oslobodilo novac koji danas ide na održavanje.

### 8.6 Premijer

Premijer redom daje novac ponudi sa najvećom vrijednošću po EUR, dok ne potroši prihod ili dok sljedeća ponuda ne vrijedi manje od rezerve. Uz to:

- profil i nacionalni ciljevi blago pomjeraju vrijednosti, ali ne određuju udio;
- u opasnosti ulaganja koja se vraćaju tek za deset godina vrijede manje, jer ih država možda neće dočekati;
- nesigurna procjena vrijedi manje od sigurne;
- nagle promjene imaju cijenu: ministar u jednom ciklusu ne može dobro potrošiti deset puta više nego u prošlom;
- premijer pamti ko je obećao više nego što je ispunio.

Vanredni budžet dobija još dva okidača: nagla promjena opasnosti i nagli rast vojske neprijateljskog susjeda.

### 8.7 Šta je ovdje broj, a šta granica

Nema granica, ali ima brojeva: koliko država cijeni novac danas u odnosu na kasnije, koliko prosječno košta izgubljen rat, koliko je procjena sigurna. Ti brojevi određuju **koliko nešto vrijedi**, a ne koliko ko smije dobiti. Svaki od njih treba izmjeriti ili objasniti, i čuvati na jednom mjestu.

## 9. Proba nove logike

Probna verzija je napravljena samo u izdvojenoj kopiji. Obuhvata procjenu susjeda, korist za pet kasa i premijerov izbor, sa cijenom naglih promjena. Od ministara je promijenjeno samo dvoje: industrija i pri punoj zaposlenosti smije dizati fabrike koje se isplate, a njen višak više ne odlazi sam obrazovanju.

### 9.1 Pojedinačni slučajevi

Isti slučajevi kao u poglavlju 4, na snimcima dvije različite partije iz 1969. Procenat prihoda za vojsku.

| Slučaj | Danas, partija 1 | Novo, partija 1 | Danas, partija 2 | Novo, partija 2 |
|---|---|---|---|---|
| Rumunija dobra sa SFRJ i Bugarskom | 8 | 4 | 9 | 5 |
| Rumunija loša sa SFRJ, dobra sa Bugarskom | 8 | 9 | 9 | 23 |
| Rumunija loša sa SFRJ i Bugarskom | 8 | 12 | 9 | 25 |
| Albanija dobra sa SFRJ i Grčkom | 64 | 28 | 52 | 26 |
| Albanija loša sa SFRJ, dobra sa Grčkom | 64 | 62 | 52 | 51 |
| Albanija u užasnim odnosima sa obje | 68 | 78 | 52 | 73 |

Šta se vidi:

- Kad je Albanija sa svima dobra, plaća samo održavanje postojeće vojske (26–28 %). Ništa ne dokupljuje.
- Kad je opkoljena, vojska dobija gotovo sve što ostane. To nije zadato, nego proizlazi iz toga što joj sljedeći poen vojske čuva više nego što fabrika donosi.
- U drugoj partiji dio novca u opasnosti ide i spoljnim poslovima (14–18 %), jer je tada popravljanje odnosa jeftiniji način da se opasnost smanji.
- Rumunija više razlikuje dobre i loše odnose sa SFRJ. Loša Bugarska dodaje samo dva do tri procentna poena, jer je znatno slabija od Rumunije.

Puna raspodjela u prvoj partiji (vojska / obrazovanje / industrija / infrastruktura / spoljni poslovi / rezerva):

| Slučaj | Raspodjela, % prihoda |
|---|---|
| Rumunija dobra sa obje | 4 / 13 / 19 / 5 / 1 / 58 |
| Rumunija loša sa obje | 12 / 13 / 19 / 5 / 2 / 49 |
| Albanija dobra sa obje | 28 / 1 / 18 / 25 / 1 / 27 |
| Albanija loša samo sa SFRJ | 62 / 1 / 12 / 12 / 2 / 11 |
| Albanija u užasnim odnosima sa obje | 78 / 1 / 7 / 0 / 5 / 9 |

Rumunija ostavlja pola prihoda u rezervi. To pokazuje da joj 1969. ponestaje isplativih ulaganja, a ne da je štednja cilj. Tu je mjesto za dugoročne ciljeve iz poglavlja 8.5, za pomoć i za pozajmice, kojih u probi još nema.

### 9.2 Cijele partije

Poređenje je na kraju mjerenja (potez 91, 1967). „Danas“ je prosjek tri partije, a „novo“ jedna partija sa prirodnim odnosima.

| Država | BDP danas | BDP novo | Vojni poeni danas | Vojni poeni novo | Stanovništvo, razlika |
|---|---|---|---|---|---|
| Jugoslavija | 12,4 | 15,6 | 32.300 | 19.700 | +27 % |
| Bugarska | 9,0 | 10,1 | 15.800 | 12.200 | −8 % |
| Grčka | 9,6 | 8,5 | 15.100 | 14.500 | −10 % |
| Albanija | 1,6 | 1,9 | 16.900 | 7.300 | +17 % |
| Rumunija | 24,0 | 21,6 | 26.000 | 15.700 | −11 % |
| Mađarska | 7,9 | 8,1 | 17.800 | 11.100 | −8 % |
| **Zbir** | **64,5** | **65,8** | **123.800** | **80.500** | |

BDP je godišnji, u milionima EUR.

**Brži početak.** Do 1950. zbir BDP-a šest država je veći za 21 %, do 1956. za 9 %, a do 1967. za 2 %. Nezaposlenost u Jugoslaviji je 1950. na 12 %, a danas je u to vrijeme 54 %. Prednost se kasnije topi iz razloga navedenih u 9.3.

**Trka u naoružanju postoji kad za nju ima razloga.** Rumunija je u posebnoj partiji cijelo vrijeme držana u lošim odnosima (−60) sa SFRJ i Bugarskom:

| 1967. | Rumunija dobra sa obje | Rumunija loša sa obje |
|---|---|---|
| Vojni poeni Rumunije | 15.700 | 47.000 |
| Vojni poeni SFRJ | 19.700 | 42.800 |
| Vojni poeni Bugarske | 12.200 | 44.700 |
| BDP Rumunije | 21,6 | 19,1 |
| BDP Bugarske | 10,1 | 8,1 |

Rumunija prestiže SFRJ, a SFRJ i Bugarska odgovaraju. Trka ima cijenu koju svi plaćaju. To niko nije zadao: proizlazi iz izvještaja o susjedima.

**Albanija u užasnim odnosima sa obje** daje na vojsku 45–72 % prihoda i do 1967. ima 13.200 poena, umjesto 7.300. BDP joj je 1,1 umjesto 1,9. I Grčka se tada više naoružava: 1956. ima 8.400 poena umjesto 4.200.

### 9.3 Šta proba još ne radi dobro

Ovo su razlozi zbog kojih probni kod ne treba prenijeti u igru, nego uraditi plan iz poglavlja 10.

- **Višak novca stoji.** Do 1967. neiskorišteno je 279 miliona EUR u šest država, od toga 118 miliona u Rumuniji (preko pet godišnjih prihoda). Danas je to između 0,5 i 2,9 miliona po državi. Premijer s pravom ne troši tamo gdje se ne isplati, ali nema nijednu drugu ponudu: dugoročni cilj, pomoć, pozajmicu. Zato su Rumunija i Grčka na kraju siromašnije nego danas za 10–11 %.
- **Trka za stanovnike.** Jugoslavija od 1951. daje 34–59 % na infrastrukturu i tako uzima stanovništvo drugima. Za nju je to isplativo, a za sve zajedno nije, jer je broj rođenih zajednički.
- **Obrazovanje se gotovo nikad ne isplati.** Po računu iz probe EUR uložen 1969. vraća najviše 0,07 EUR. Države zato plaćaju skoro samo održavanje postojećih univerziteta, a Jugoslavija nema ni njega. Prije koraka 4 treba provjeriti da li je to tačno ili je račun preuzak.
- **Skokovi kod malih država.** Albanija i uz dobre odnose u dva navrata (1961. i 1965.) za jedan ciklus daje više od pola prihoda na vojsku. Kad nema dobrih ulaganja, i mala opasnost izgleda kao najbolja ponuda.
- **Prva godina.** Dok vojski još nema, računi su nepouzdani. Premijer Jugoslavije je u prvom potezu 96 % prihoda ostavio kao uštedu. Proba uštedu upisuje u kasu industrije, pa je to slučajno pomoglo brzom početku.
- **Nema unutrašnjeg rizika.** Ustanak i otcjepljenje nisu ušli u račun.

## 10. Plan

Svaki korak je zaseban tiket i zaseban PR, i igra poslije svakog radi. Fajlovi ostaju ispod 200 linija. Folder `shared/government/reports/`, `neighborPowers.js`, `budgetValueAllocator.js` i `neighborReportService.js` su novi, a ostali navedeni fajlovi već postoje. Nijedan korak ne mijenja mandate igrača ni sačuvane partije, osim gdje piše.

| Korak | Šta | Glavna mjesta | Rizik | Zavisi od |
|---|---|---|---|---|
| **1. Susjed je konfederacija** | premijer, spoljni poslovi i budžet koriste istu sliku susjeda kao generali | nova `shared/government/neighborPowers.js`; `militaryBudgetDesire.js`, `foreignBudgetDesire.js`, `foreignSupportHandlers.js`, `premierCabinetService.js` | mali | – |
| **2. Izvještaj o susjedima** | spoljni poslovi prije budžeta daju vjerovatnoću napada po susjedu; prikaz u vladi | `shared/government/reports/neighborAssessment.js`, `backend/src/services/foreign/neighborReportService.js`, `aiTurnPhasesService.js` | srednji | 1 |
| **3. Zajednički oblik ponude** | ministri uz sadašnju želju šalju i ponude sa koristi; premijer ih zasad samo bilježi | `shared/government/reports/ministerOffer.js`, `budgetProposalService.js` podijeljen po ministrima | mali | – |
| **4. Industrija, obrazovanje, infrastruktura** | korist iz stvarnih fabrika, inženjera i radnika; gašenje fiksnih pragova rasta; provjera računa obrazovanja i trke za stanovnike | `shared/government/reports/{industry,education,infrastructure}Offer.js`, tri planera | srednji | 3 |
| **5. Odbrana** | korist iz opasnosti, dugoročni cilj, ponuda rezerve; cilj snage prema opasnosti umjesto prosjeka susjeda | `shared/government/reports/defenseOffer.js`, `armsRacePolicy.js`, `generalBudgetRequest.js` | veliki | 2, 3 |
| **6. Finansije i unutrašnji poslovi** | vrijednost rezerve, **ponude za višak novca** (pozajmica, pomoć, otplata), teret dugova, rizik ustanka | `shared/government/reports/{finance,interior}Report.js` | srednji | 3 |
| **7. Premijer bira po vrijednosti** | nova raspodjela umjesto `splitByNeed`; razlog za svaku odluku; stara ostaje iza prekidača dok mjerenje ne potvrdi novu | `shared/government/budgetValueAllocator.js`, `budgetCyclePlanner.js`, `premierBudgetService.js` | veliki | 4, 5, 6 |
| **8. Spoljna politika kao zamjena za oružje** | pomoć i ugovori ciljaju najopasnijeg susjeda; prag za savez dostižan i zavisan od zajedničke opasnosti | `foreignTreatyPolicy.js`, `foreignDesirePolicy.js`, `foreignOptions.js` | srednji | 2, 7 |
| **9. Pamćenje i okidači** | poređenje obećanog i ostvarenog; vanredni budžet na promjenu opasnosti | `budgetTriggerPolicy.js`, nova tabela za ishode ponuda | mali; nova tabela | 7 |
| **10. Čišćenje** | uklanjanje starih koeficijenata i prekidača | `militaryDesirePolicy.js`, `budgetSituationPolicy.js`, `ministerIdleTransfer.js` | mali | 7–9 |

Prvi korak vrijedi uraditi odmah: to je greška, mala je i popravlja i sadašnju logiku.

### Zahtjevi i dijagrami po koracima

| Korak | Novi softverski zahtjevi | Mijenjaju se | Nasljeđuje |
|---|---|---|---|
| 1 | susjedna sila u budžetu i spoljnim poslovima | REQ-SW-715 | REQ-048, REQ-051 |
| 2 | izvještaj o susjedima, vjerovatnoća napada | REQ-SW-418 (samo se koristi) | REQ-051 |
| 3 | oblik ponude ministra | REQ-SW-413 | REQ-048 |
| 4 | korist ulaganja po ministarstvu | REQ-SW-759, REQ-SW-1121 | REQ-003 |
| 5 | korist odbrane, dugoročni cilj, ponuda rezerve | REQ-SW-547, REQ-SW-548 | REQ-047 |
| 6 | izvještaj finansija i unutrašnjih poslova | – | REQ-050 |
| 7 | izbor po vrijednosti, razlozi odluke | REQ-SW-414, REQ-SW-549, REQ-SW-715 | REQ-048 |
| 8 | spoljna politika prema opasnosti | – | REQ-051, REQ-043 |
| 9 | praćenje ishoda, novi okidači | REQ-SW-412 | REQ-048 |

Uz svaki korak ažuriraju se tri dijagrama: runtime (redoslijed vlade), class (izvještaj, ponuda, raspodjela) i block (veze ministara i premijera). Brojevi novih zahtjeva se dodjeljuju pri pisanju.

### Kako se svaki korak provjerava

1. Jedinični testovi za svaku procjenu: dva neprijatelja su gora od jednog, dobar odnos od lošeg, zasićeno ministarstvo traži manje.
2. Šest slučajeva iz poglavlja 4 kao stalni test.
3. Tri cijele partije prije i poslije, isti scenario. Prate se udjeli kasa, BDP, nezaposlenost, vojni poeni, odnosi i ratovi.
4. Provjera ministara: jednoj državi se dodijeli isti iznos u jednu kasu, pa se poslije 24 poteza uporedi stvarni rast sa obećanim. Ako ministar stalno griješi, mijenja se njegov račun, a ne premijer.

Korak 7 prelazi u redovnu upotrebu tek kad su na iste tri partije BDP i nezaposlenost bar jednako dobri kao danas u svakoj državi, višak novca ne raste iz godine u godinu, a slučajevi Albanije i Rumunije se jasno razlikuju.


## 11. Ograničenja

- Sadašnje stanje je mjereno na tri partije, a svaki slučaj nove logike u cijeloj partiji odigran je samo jednom. Razlike od nekoliko procenata ne treba čitati kao dokaz.
- Odnosi −80 i −60 u probnim partijama su zadati i držani cijelo vrijeme. U pravoj partiji se mijenjaju.
- Mjeren je samo scenario Balkanika 1945, u kojem AI vodi sve države. Igrač u partiji mijenja sliku, pa se tvoja partija iz 1968. ne može ponoviti tačno.
- Koliko košta izgubljen rat (pola prihoda države, više ako susjed traži cijelu teritoriju), koliko je država strpljiva i koliko košta vojni poen su procjene. One pomjeraju brojeve, ali ne i smjer. U koracima 2 i 5 treba ih izmjeriti.
- Članice konfederacije, države u ratu, egzil i ustaničke vlade nisu obuhvaćene probom. U partijama sa sadašnjim kodom nije bilo ratova, pa ponašanje u ratu nije mjereno.
- Korist ministara u probi je računata uprošćeno, u jednom fajlu. Prava izvedba traži poseban račun po ministarstvu, sa testovima.
- Probni kod nije dio projekta i ne treba ga prenositi. Služio je da se vidi da li pristup radi.

## 12. Odluke vlasnika

Odgovori su dati 1. 1. 2027. na stranici sa odlukama. Mehanike igre ostaju iste, a mijenja se samo rad vlade.

### Pravila koja vlada dotiče

| Izmjena | Odluka | Pojašnjenje |
|---|---|---|
| Savezna ulaganja više ne nestaju | odobreno | |
| Konfederacija je država kao i svaka druga (#1160) | odobreno | |
| Profil pomjera odluku, ali je ne propisuje | odobreno | tekst REQ-048 izmijenjen |
| Cilj vojske zavisi od opasnosti | odobreno, uz dopunu | ekonomski jaka država sa neprijateljskim susjedom smije ciljati da ga **pretekne**, ako to lako može da plati; sa saveznicima joj to treba manje |
| AI sklapa saveze i popravlja odnose kad je ugrožen | odobreno | |
| Vanredni budžet i zbog opasnosti | odobreno | |
| Premijer pamti ko je održao obećanje | odobreno | |

### Ministri

Svih osam izmjena je odobreno. Dva uslova važe za cijelu izvedbu:

- **Brzina.** Nova računica ne smije značajno usporiti obradu poteza.
- **Novac.** Države ne smiju nekontrolisano gomilati sve više novca.

### Pitanja

| Pitanje | Odluka |
|---|---|
| Dugoročni cilj | Da, i kad usporava razvoj, ako za to postoji dovoljno jak razlog, na primjer veoma loši odnosi sa tom državom. |
| Manja vojska u miru | Ide u **zaseban tiket**: ministar odbrane treba da može uraditi pravu reformu vojske. To znači da rasformira, reorganizuje i pregrupiše jedinice, proda zastarjelo oružje koje ne može zamijeniti, i da organizacija odgovara periodu (1940–60, 1980–2000, 2000–20). |
| Višak novca | Rezerva, pozajmice, pomoć, dugoročni ciljevi i raniji povrat dugova. Država smije novcem da ostvaruje i svoje ciljeve u drugim zemljama. Savezničke vlade u drugim zemljama su nova mehanika, pa idu u zaseban tiket. |
| Izvještaji | Vidljivost ostaje kao danas, samo se prikaz prilagodi novom sadržaju. |
| Granica infrastrukture 150 | Uklanja se odmah. Odlučuje isplativost. |
| Sporazumi republika | Republika smije pregovarati. Drugi uglavnom pregovaraju sa SFRJ, ali nekad imaju interes i sa republikom, ako ona ima svoje spoljne poslove. |
| Tvoja vlada | Nova logika važi isto i za nju, kad je mandat uključen. |
| Postojeće partije | Važi i u njima, od sljedećeg budžeta. |

### Šta se zbog toga mijenja u planu

- **Korak 0:** ispravka saveznih ulaganja, kao poseban bug.
- **Korak 4:** granica 150 se uklanja. Ministar infrastrukture zato mora računati i trajno održavanje i posao za nove stanovnike, da ne nastane trka iz poglavlja 9.3.
- **Korak 5:** cilj može biti i preticanje neprijateljskog susjeda. Koliko vrijedi, zavisi od odnosa, prihoda i saveznika. Ponuda rezerve se seli u tiket o reformi vojske.
- **Korak 7:** uslov za prelazak je i da potez ne traje primjetno duže nego danas.
- **Korak 8:** republika sa spoljnom autonomijom ostaje mogući sagovornik, ali je glavna adresa konfederacija.

## 13. Provedeno i izmjereno

### Šta je urađeno

| Tiket | Šta | Zahtjevi |
|---|---|---|
| [#1162](https://github.com/bagi002/ARMISKOP/issues/1162) | savezna ulaganja SFRJ ostaju i kad u istom potezu ulaže republika | REQ-SW-1519 |
| [#1160](https://github.com/bagi002/ARMISKOP/issues/1160) | konfederacija je drugima jedna država, a njena snaga je zbir svih vojski | REQ-SW-1520 |
| [#1163](https://github.com/bagi002/ARMISKOP/issues/1163) | ministri daju ponude, premijer bira po vrijednosti; pomoć, rezerva, krediti, savezi, pamćenje i vanredni budžet | REQ-SW-1521 do 1530 |
| [#1164](https://github.com/bagi002/ARMISKOP/issues/1164) | reforma vojske, organizacija po dobu i prodaja zastarjelog | REQ-SW-1532 do 1534 |

Koraci 1–10 iz poglavlja 10 su time završeni. Stara logika je uklonjena, bez prekidača, jer je nova na mjerenju bila bolja. Prijateljske vlade u drugim zemljama ([#1165](https://github.com/bagi002/ARMISKOP/issues/1165)) nisu rađene: to je nova mehanika i čeka odgovore vlasnika.

### Kako je mjereno

Stara vlada su tri partije sa kodom koji već ima ispravku iz #1162, da se poredi samo rad vlade. Nova su dvije partije sa svim izmjenama. Sve traju od 1945. do 1968. i u njima AI vodi sve države. Računato je u kopiji izvan projekta, a aplikacija nije pokretana.

### Koliko prihoda ide na vojsku

Ovo je pravi vojni trošak (nabavka, održavanje, plate, baze) u prihodu države.

| Država | 1946–50, staro → novo | 1951–56 | 1957–62 | 1963–67 |
|---|---|---|---|---|
| SFRJ | 10 % → 4 % | 8 % → 2 % | 9 % → 5 % | 12 % → 6 % |
| Bugarska | 12 % → 5 % | 11 % → 4 % | 10 % → 8 % | 12 % → 9 % |
| Grčka | 12 % → 5 % | 12 % → 2 % | 9 % → 5 % | 11 % → 6 % |
| **Albanija** | 22 % → 20 % | 31 % → 15 % | 65 % → 18 % | 65 % → 34 % |
| Rumunija | 8 % → 4 % | 6 % → 3 % | 7 % → 4 % | 7 % → 3 % |
| Mađarska | 15 % → 5 % | 13 % → 7 % | 13 % → 6 % | 16 % → 7 % |

Albanija je dobra sa oba susjeda, pa više ne juri njihov prosjek. Od 1963. njen udio ponovo raste (23 % u jednoj partiji, 45 % u drugoj): gradovi, fabrike i škole su tada skoro popunjeni, pa i malo smanjenje rizika vrijedi koliko i još jedna fabrika.

### Kakva je privreda

| 1967. | BDP staro | BDP novo | Razlika | Vojni poeni staro | Vojni poeni novo |
|---|---|---|---|---|---|
| SFRJ | 19,0 | 19,8 | +4 % | 31.800 | 15.200 |
| Bugarska | 7,9 | 8,8 | +11 % | 15.500 | 12.300 |
| Grčka | 8,1 | 9,7 | +19 % | 15.400 | 8.200 |
| Albanija | 1,3 | 1,7 | +28 % | 15.400 | 7.200 |
| Rumunija | 21,0 | 19,8 | −5 % | 25.200 | 12.700 |
| Mađarska | 6,9 | 8,6 | +25 % | 17.700 | 8.300 |

BDP je godišnji, u milionima EUR. Zbir svih država je veći za 28 % krajem 1949, za 4 % krajem 1956. i za 7 % u 1967.

- **Posao se nađe ranije.** Krajem 1950. nezaposlenost je 1–10 %, a u Albaniji 19 %. Ranije je bila 19–34 %, a u Albaniji 50 %. Samo je Rumunija i tada bila na 2–6 %. Od 1953. je u obje verzije niska.
- **Novac se ne gomila bez kraja.** U kasama je 1967. prihod od 1,0 do 1,35 poteza, a ranije od 0,3 do 1,1. Albanija ima 2,7 poteza, a ranije 1,4.
- **Potez ne traje duže.** Na istom računaru nova vlada obradi potez iz 1968. za 9,5 s, a stara za oko 10 s. Od toga reforma vojske dodaje oko 0,6 s.

### Šta radi reforma vojske

Stara partija je nastavljena 16 poteza od 1968, sa uključenom reformom:

| | Jedinica prije | Jedinica poslije | Teškog naoružanja po jedinici prije | poslije |
|---|---|---|---|---|
| SFRJ | 44 | 23 | 23 | 34 |
| Grčka | 21 | 14 | 24 | 33 |
| Mađarska | 22 | 19 | 23 | 24 |
| Bugarska | 21 | 18 | 23 | 24 |
| Rumunija | 28 | 26 | 24 | 24 |
| Albanija | 15 | 15 | 26 | 27 |

Prvo nestaju skoro prazne jedinice (5 do 25 % pune snage), a njihovo naoružanje popunjava ostale. Zastarjelo je kupila država kojoj je trebalo, na primjer Albanija od Bugarske. Albanija nije rasformirala nijednu jedinicu, ali nove nije pravila.

### Šta se dešava kad ima neprijatelja

U posebnoj partiji su odnosi Albanije sa SFRJ i Grčkom cijelo vrijeme držani na −80. Odigrana je do 1958.

| | Dobri odnosi | Užasni odnosi |
|---|---|---|
| Albanija, dio prihoda za vojsku 1946–50 | 20 % | 73 % |
| Albanija, dio prihoda za vojsku 1951–56 | 14 % | 26 % |
| Vojni poeni krajem 1950: Albanija | 1.400 | 4.500 |
| Vojni poeni krajem 1950: SFRJ | 3.900 | 9.500 |
| Vojni poeni krajem 1950: Grčka | 2.400 | 5.300 |
| BDP Albanije 1956, milioni EUR | 1,45 | 0,71 |

Trka i dalje postoji, ali samo kad za nju ima razloga, i sve tri države je plaćaju. Do rata nije došlo.

### Šta ostaje

- **Rumunija** je jedina država kojoj je BDP manji nego ranije (−5 %). To vrijedi pogledati uz razradu ekonomije (#1161).
- **Albanija kasnije.** Kad mala država popuni sva ulaganja, višak joj ide u vojsku ili stoji. Tek ekonomija iz #1161 joj može dati bolju ponudu.
- **Republike** uz novu vladu nemaju teritorijalnu odbranu, jer ih štiti savezna vojska. Ranije su je dobijale oko 1965.
- **Malo partija.** Nova vlada ima samo dvije partije, pa razlike od nekoliko procenata nisu dokaz. Ratova nije bilo, a ni igrača.

### Prijedlog teksta za REQ-048

Vlasnik je prijedlog usvojio 2.1.2027. i tekst je upisan u `high_level_requirements.yaml`. Raniji tekst je govorio da premijer „određuje procente kasa prema profilu“, što više nije tačno.

> Država ima strateški profil (Uravnotežen, Militaristički, Ekonomski, Razvojni). Premijer jednom u N poteza, i vanredno kada počne ili se završi rat, kasa ne pokriva obaveze, padne glavni grad, stignu UN sankcije, dođe novi premijer ili se opasnost od susjeda naglo promijeni, prikuplja ponude ministara i novac daje onima koje državi najviše vrijede. Profil pomjera vrijednost ponuda, ali ne propisuje procente. Odluka se primjenjuje odmah i ima izvještaj. GM je može pregaziti do sljedećeg ciklusa. Premijer imenuje ministre iz inženjera države i mijenja ih znatno boljim. Sve ovo su opcije mandata premijera.
