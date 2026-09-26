# Pregled računica i predlog rebalansa bitke

Datum: 26.09.2026. Analiza implementacije prije borbenog rebalansa v2, nakon rebalansa marketa.

Naknadno su korigovane mehanike osim tačke 8: [primijenjene izmjene](battle_balance_v2.md).
Sačuvani JSON primjeri ispod predstavljaju ranije stanje; dijagnostička skripta
poziva tekući kod i poslije izmjena daje nove rezultate.

ARMISKOP se ovdje posmatra kao simulacija kojom upravlja game master.
Ručno odobravanje i korigovanje ishoda nije problem koji treba ukloniti.
Cilj je da automatski predlog bude dosljedan i uvjerljiv, kako GM ne bi morao
ručno popravljati matematičke anomalije.

**Preporuka: prvo korigovati raspodjelu štete, granicu gubitaka, zauzimanje
teritorije i završetak bitke. Tek zatim podešavati numeričke koeficijente.**
Rebalans kataloga ne može sam ispraviti ove probleme algoritma.

Ovo je izvještaj sa predlozima, ne implementacija novih pravila. Borbeni kod,
baza, requirements i dijagrami nisu mijenjani. Pročitani su REQ-028/029,
REQ-SW-059–066, 085/086, 088, 090/091 i povezani dijagrami.
Mnogi navedeni problemi slijede postojeće requirements: njihova korekcija
zahtijevala bi promjenu pravila, a ne samo popravku koda.

## Trenutni obračun

1. Zbir karakteristika svake kategorije je `količina × karakteristika`.
2. Vazdušni ATK čine avioni i PVO. PVO se uključuje samo ako protivnik na
   početku kruga ima avion ili helikopter. Vazdušni DEF čine avioni i PVO.
3. Kopneni ATK i DEF čine tenkovi, oklopna vozila, artiljerija i helikopteri.
4. Fond štete je `max(ATK − DEF × U, 0.20 × ATK)`. U je 1.15 protiv
   odbrambene strane, inače 1. Nulti ATK daje nultu štetu.
5. AIR prvo uništava avione, zatim helikoptere, PVO i ostalo kopno.
   Ako ne može uništiti nijedan preostali cilj višeg prioriteta, staje.
6. GROUND može pogoditi tenkove, oklopna vozila, artiljeriju i helikoptere.
   Helikopter plaća `2 × HELTH`; ostale ciljeve `HELTH`.
7. Zajednička granica gubitaka je `max(35% ukupnog HELTH, najmanji HELTH
   jednog angažovanog sredstva)`. AIR je troši prije GROUND obračuna.
8. Dio neiskorišćenog fonda prenosi se u sljedeći krug, odvojeno po strani i
   domenu, najviše do cijene najtežeg preostalog cilja.
9. Prodor je `GROUND + 0.25 × AIR`. Relativna prednost određuje pomjeranje do
   25% **izabrane ciljne teritorije** po krugu. Dovoljan je jedan preživjeli
   tenk, oklopno vozilo ili artiljerijsko sredstvo da se dozvoli napredovanje.
10. Pri završetku se teritorija prenosi prema položaju fronta, nezavisno od
    razloga završetka. Jedan redovni krug odgovara potezu od tri mjeseca.

Izvori: [fondovi](../../backend/src/combat/combatPointsPolicy.js),
[konstante i prenos](../../backend/src/combat/combatBalancePolicy.js),
[gubici](../../backend/src/combat/casualtyAllocator.js),
[front](../../backend/src/combat/territoryPolicy.js).

## Mehanike koje treba korigovati

### 1. Granica gubitaka može napraviti neuništivu formaciju — kritično

**Zamjerka.** Pravilo 35% ograničava HELTH potpuno uništenih primjeraka,
ali nema trajnog oštećenja pojedinačnog sredstva. Prenos fonda ne zaobilazi
istu granicu u sljedećem krugu.

**Provjeren primjer.** Dva aviona sa po 400 HELTH i jedan PVO sa 100 HELTH:
ukupno 900, granica 315. Svaki avion zahtijeva 400, pa nijedan ne može biti
uništen. PVO se ne razmatra dok postoje avioni. Pri AIR fondu 10.000 po
krugu, poslije **20 krugova nema nijednog gubitka**. Prenos staje na 400.
Ovo može biti preostala formacija nakon gubitka kopnenih jedinica; primjer
ne pretpostavlja da je dozvoljeno započeti bitku bez kopna.

**Predlog.** Dugoročno uvesti trajno oštećenje konkretnog cilja. Granica bi
ograničavala novonaneseno oštećenje u krugu, a ne zbir punog HELTH-a sredstava
koja baš tada prelaze prag uništenja. Ranije oštećen avion tako može biti
uništen bez vještačkog povećanja novonanesene štete.

**Manja prva korekcija.** Ako se zadrže diskretni gubici, dozvoliti jedan
inače legalan cilj kada je njegov HELTH jedina prepreka granice, uz dovoljno
fonda. To mora biti eksplicitno odstupanje od 35%, provjereno zajedno sa
AIR/GROUND raspodjelom; samo povećanje procenta nije pouzdano rješenje.

Izvori: `resolveRoundHealthLossCap`, `spendAirFund`, `spendFundOnCategorySet`.
Povezani zahtjevi: REQ-SW-062/088.

### 2. PVO uništava tenkove, a tenkovi ne mogu uništiti PVO — kritično

**Zamjerka.** PVO i avioni ulaze u isti AIR fond, koji gubi informaciju o
porijeklu napada. Prisustvo samo jednog protivničkog helikoptera otključava
čitav PVO ATK za sve naredne ciljeve tog kruga. Istovremeno PVO nije dozvoljen
cilj kopnene vatre.

**Provjeren primjer.** Deset PVO sredstava sa ATK 100 daje AIR 1.000 ako
protivnik ima jedan helikopter sa HELTH 50 i 20 tenkova sa HELTH 100.
AIR fond obara helikopter i uništava **šest tenkova** unutar granice 717,5.
Bez helikoptera isti PVO daje nula AIR poena. U drugom primjeru GROUND fond
100.000 protiv deset PVO sredstava ne uništava ništa.

**Predlog.** Odvojiti najmanje protivvazdušni napad, avionski napad na
kopno i kopneni napad. PVO napada avione/helikoptere; njegov višak ne postaje
bombardovanje tenkova. Kopnena vatra mora moći uništiti PVO, uz kasnije
modifikatore dometa/izloženosti ako ih uvedemo. Podrška napredovanju dolazi
od stvarno raspoređenog napada na kopno, a ne od PVO poena.

DEF cilja takođe treba primijeniti u odgovarajućem sukobu: trenutno DEF
helikoptera ne štiti od AIR napada, dok DEF PVO ne učestvuje u kopnenoj
odbrani. Razdvajanje fondova ne smije tri puta obračunati isti ATK ili DEF.

Izvori: `resolveAirPoints` i skupovi u `combatCategories.js`.
Povezani zahtjevi: REQ-SW-061/062/064/088.

### 3. Vazdušni gubici mogu potpuno ugasiti kopnenu borbu — visok prioritet

**Zamjerka.** Oba domena troše istu granicu, ali AIR uvijek prvi. To nije
simultan izbor gubitaka, iako se osnovni fondovi računaju simultano.

**Provjeren primjer.** Deset aviona i deset tenkova, svaki sa HELTH 100,
imaju zajedničku granicu 700. Protivnički AIR 10.000 i GROUND 10.000
uništavaju sedam aviona i **nijedan tenk**. Kopneni napad ostaje bez prava
na gubitke zbog redoslijeda obrade, ne zbog odbrane tenkova.

**Predlog.** Najprije izračunati dozvoljeno oštećenje po domenu i dostupnim
ciljevima, pa zajedničku granicu raspodijeliti proporcionalno ostvarivom
pritisku. Neiskoristivi dio jednog domena može se ponuditi drugom.
Oba domena koriste jedan registar preostale količine/oštećenja da isti
primjerak ne bude izgubljen dva puta. Ne uvoditi dva nezavisna limita od 35%.

Izvor: `allocateSideCasualties`. Povezani zahtjevi: REQ-SW-062/088.

### 4. Osvajanje zavisi previše od broja koji GM upiše kao cilj — visok prioritet

**Zamjerka.** Ista snaga, isti odnos i isti krug daju stostruko više
osvojene teritorije ako se cilj poveća stostruko. Apsolutni broj sredstava
ne određuje kapacitet napredovanja: proporcionalno skalirane vojske imaju
isti procenat prodora. Jedna preživjela kopnena platforma otključava cijeli
prodor ogromne vazdušne grupe. Artiljerija sama može držati teritoriju.

**Provjeren primjer.** PUSH 100 prema 75 daje prednost 25%. Cilj 100 km²
znači pomjeranje 25 km²; cilj 10.000 km² znači 2.500 km². Promijenjen je
samo cilj, ne vojske. Limit koristi cilj i za protivnapad odbrane, iako njeno
raspoloživo napredovanje ograničava napadačevo zaleđe.

**Predlog.** Uvesti kapacitet napredovanja vezan za preživjelu manevarsku
snagu, operativni tempo i teren. Ciljana teritorija postaje ograničenje
obima operacije, a ne izvor brzine. Konceptualno:

`pomjeranje = min(preostala teritorija, kapacitet manevarskih snaga × f(prednost) × tempo)`

Za prvu verziju manevarsku snagu mogu predstavljati tenkovi i oklopna vozila;
artiljerija i avijacija daju podršku sa ograničenim doprinosom. Ako ne uvodimo
pješadiju, izričito navesti da manevarska sredstva predstavljaju širu formaciju.
Koeficijent km² po bodu mora se kalibrisati za tromjesečni potez. Formula je
predlog strukture, ne već izabrana numerička kalibracija.

Izvor: `resolveFrontShift`, `canOccupyTerritory`. Zahtjev: REQ-SW-064.

### 5. Potpuno uništen napadač može dobiti teritoriju — visok prioritet

**Zamjerka.** Razlog završetka ne utiče na teritorijalno poravnanje. Ista
pravila važe za dogovoreni završetak, uništenje i potpuno povlačenje.

**Provjeren primjer.** Napadač počinje krug na +50 km², gubi posljednji
tenk, odbrana pomjeri front 25 km² nazad. Bitka završi zbog uništenja
napadača, ali se preostalih **+25 km² dodijeli napadaču**.
Kod potpunog dobrovoljnog povlačenja postojeća pozitivna linija fronta
slično ostaje osnova prenosa teritorije.

**Predlog.** Razdvojiti dogovoreni završetak od poraza/povlačenja. Kada
strana ostane bez snage za držanje teritorije, predlog treba poništiti njen
neodrživi dobitak, osim ako ga preuzima druga relevantna formacija.
Povlačenje može imati organizovani i prisilni ishod, ali ne treba automatski
pokloniti cijeli cilj pobjedniku. GM zadržava pravo da odobri drugačije
poravnanje, sa jasno navedenim razlogom.

Pragovi napadač 50% cilja / odbrana 1 km² jesu eksplicitni HLR izbor.
Predlažem da budu mogućnost predlaganja završetka, uz GM odluku, a ne dokaz
vojne pobjede. HLR sadržaj ovim izvještajem nije mijenjan.

Izvori: `resolveAutomaticCompletion`, `settleBattle`, `withdrawBattleUnits`.
Zahtjevi: REQ-SW-065/085, REQ-028.

### 6. DEF nakon određenog praga prestaje da vrijedi — visok prioritet

**Zamjerka.** Pri `ATK=100`, bez utvrđenja, protivnički DEF 80, 100 ili
1.000 uvijek daju štetu 20. Dodatna odbrana iznad praga nema marginalni
učinak protiv tog napada, iako se svaki DEF bod plaća pri kupovini i
modernizaciji. Više DEF-a i dalje može koristiti protiv jačeg protivnika;
tvrdnja nije da je uvijek beskoristan.

Bonus utvrđenja 15% takođe nestaje kada su oba slučaja već na minimumu 20%.
To znači da odbrambeni položaj u velikom broju susreta ne daje razliku.

**Predlog.** Testirati glatku krivu sa opadajućim prinosom, npr.
`šteta = ATK² / (ATK + k × efektivni DEF)`, uz poseban slučaj ATK=0.
Svaki DEF bod tada može smanjiti štetu, a pozitivan ATK ne postaje tačno
nula. Parametar k odabrati prema željenom trajanju borbe. Ne zamijeniti
formulu bez poređenja: k=1 pri ATK 100 / DEF 80 daje oko 55,56 umjesto
sadašnjih 20, što bi drastično ubrzalo gubitke.

Ovu promjenu raditi zajedno sa trajnim oštećenjem, da mala pozitivna šteta
ima smisla i na najotpornijim ciljevima. Cjenovnu formulu zadržati; zatim
ponovo provjeriti vrijednost različitih kombinacija ATK/DEF/HELTH po istoj cijeni.

Izvor: `resolvePenetratingDamage`. Zahtjevi: REQ-SW-061/088/092.

### 7. Organizacija jedinica mijenja koji modeli stradaju — srednji prioritet

**Zamjerka.** Gubici se raspoređuju po odnosu izgubljenih i početnih
primjeraka svake jedinice, pa zatim po kvalitetu. Administrativno
pregrupisavanje iste opreme može značajno promijeniti rezultat.

**Provjeren primjer.** Deset slabih vozila HELTH 10 i deset tenkova HELTH
100, protiv GROUND 120: u istoj jedinici gubi se deset slabih vozila.
Razdvojeni u dvije jedinice gube dva slaba vozila i jedan tenk.
Ukupne snage, ukupna odbrana i granica gubitaka isti su u oba slučaja.

**Predlog.** Ako jedinice predstavljaju samo organizaciju, prvo izračunati
izloženost i gubitke po ulozi/modelu cijele strane, pa raspodijeliti po
jedinicama. Ako predstavljaju stvarne taktičke formacije, uvesti eksplicitan
položaj: prva linija, podrška, rezerva. Razlika u gubicima tada proizlazi
iz dodijeljene uloge, a ne samog prebacivanja u drugi folder.

Izvor: `casualtySelection.js`. Zahtjev: REQ-SW-062.

### 8. Prenesena šteta nije vezana za stvarno oštećen cilj — srednji prioritet

**Zamjerka.** Prenos je broj na strani bitke. Ako se oštećena formacija
povuče ili dođu nova sredstva, fond ostaje spreman da pogodi drugi cilj.
Pravilo izjednačava nedovoljnu štetu za jedan pogodak sa viškom napada
odbačenim zbog limita gubitaka. To su različite situacije.

**Predlog.** Trajno oštećenje pratiti na konkretnom sredstvu/stacku;
povučeno sredstvo nosi oštećenje sa sobom. Neiskorišćeni napad zbog slabog
tempa ili ograničenja kruga ne skladištiti kao buduću štetu. Ako želimo
operativni pritisak koji opstaje, voditi ga odvojeno kao potiskivanje ili
smanjenu spremnost, sa istekom.

GM smanjenje predloženih gubitaka treba da ponudi jasan izbor: smanjuje li
stvarnu štetu ili samo odlaže uništenje kroz oštećenje. Trenutno manji
odobreni gubici mogu ostaviti veći prenos u naredni krug. To ne treba biti
skrivena posljedica korekcije.

Izvori: `resolveCarriedDamageAfterRound`, `rebuildSideLosses`,
`applyRoundAdjustments`, `withdrawBattleUnits`. Zahtjevi: REQ-SW-088/090.

### 9. Stalno utvrđenje i potpuni učinak svih sredstava su pregrubi — niži prioritet

**Zamjerka.** Bonus 1.15 pripada ulozi odbrane cijelu bitku, čak i kada
odbrana prodire u protivničko zaleđe. Primjenjuje se i na vazdušni DEF.
Jednaki fondovi ne razlikuju napad na utvrđen položaj, mobilni protivnapad
ili avijaciju bez pripremljene infrastrukture.

Snaga prodora računa se prije gubitaka; poslije njih provjerava se samo
postoji li makar jedno kopneno sredstvo. Istovremeni vatreni učinak je dobra
osnova, ali nije dovoljan model sposobnosti da se poslije razmjene zadrži
ili proširi teren.

**Predlog.** Utvrđenje vezati za položaj i pripremljenost, prvenstveno u
kopnenom domenu. Za prodor koristiti preživjelu ili prosječnu efektivnu
manevarsku snagu tokom kruga. Ne uvoditi proizvoljan bonus svim DEF bodovima
samo zato što je strana prvobitno označena kao odbrana.

Izvori: `resolveOpponentDefenseMultiplier`, `resolveBattleRound`.
Zahtjevi: REQ-SW-064/088.

## Nove mehanike koje vrijedi dodati poslije korekcija

### A. Spremnost i snabdijevanje

Jedan ili dva sažeta pokazatelja po angažovanoj formaciji, npr. spremnost i
snabdijevanje. Ograničavaju efektivni napad, podršku i tempo. Potez borbe ih
troši, odmor i logistika vraćaju. GM može postaviti stanje ili prihvatiti
predlog. Time se iscrpljenje i prekid ofanzive mogu prikazati bez obaveznog
uništenja velikog broja sredstava. Ne uvoditi detaljne zalihe svakog metka.

### B. Taktičke uloge i namjena vazdušnih sredstava

Ograničen izbor zadataka: manevar, vatrena podrška, PVO, vazdušna borba,
napad na kopno, rezerva. Kategorija i model određuju dozvoljene zadatke;
isti ATK se raspodjeljuje, ne kopira u više fondova. To bi konačno razdvojilo
transportni helikopter od borbenog i presretač od jurišnika. Uloge moraju
biti razumljive GM-u i imati razuman automatski predlog.

### C. Teren i priprema položaja

Nekoliko tipova terena i nivo pripreme utiču na manevar, izloženost i
utvrđenje. Objašnjenje obračuna pokazuje njihove doprinose. To daje smisao
različitim sastavima vojski bez gomilanja skrivenih koeficijenata.

Ne bih u prvoj fazi uvodio slučajnost niti uklanjao GM korekcije. Predvidljiv
osnovni model i vidljivo obrazloženje korisniji su za ovu namjenu simulacije.

## Redoslijed rebalansa i kriterijumi prihvatanja

1. Ispraviti neuništivost iz tačke 1 i dozvoljene izvore/ciljeve iz tačke 2.
2. Uskladiti AIR/GROUND gubitke i tretman preostale štete.
3. Korigovati front i završetak bitke, uz očuvano GM odobrenje.
4. Izmjeriti vrijednost DEF-a, HELTH-a i ATK-a po jednakoj kupovnoj cijeni,
   pa izabrati krivu štete i tempo gubitaka.
5. Tek potom dodavati spremnost, uloge i teren.

Provjeravati male i velike formacije, iste budžete sa različitim sastavima,
različite epohe kataloga, ekstremnu nadmoć i granice 1–3 preostala sredstva.
Mjeriti trajanje bitke, izgubljenu vrijednost, gubitke po kategoriji,
preživljavanje i teritoriju. Kriterijumi: nema trajno neuništive legalne mete;
PVO ne bombarduje tenkove; povećanje cilja samo po sebi ne povećava kapacitet
osvajanja; veći DEF ne povećava primljenu štetu; organizaciona promjena bez
promjene taktičke uloge ne mijenja zbirne gubitke; potpuno uništena strana
ne dobija neodrživi teritorijalni dobitak bez eksplicitne GM odluke.

## Dokazi i granice provjere

Brojčani primjeri su dobijeni pozivanjem stvarnih čistih borbenih funkcija
nad sintetičkim ulazima. Nisu istorijske procjene niti tvrdnja da svaka
postojeća bitka ima te simptome. Primjer poravnanja spaja stvarni rezultat
resolvera i stvarnu čistu politiku poravnanja; put upisa u bazu pregledan je
u kodu, bez izvršavanja nad korisnikovom bazom.

- [Ponovljiva dijagnostička skripta](../../backend/scripts/analysis/battleBalanceProbe.js)
- [Rezultati osam grupa primjera](battle_balance_probe.json)
- Pokretanje: `node backend/scripts/analysis/battleBalanceProbe.js` iz root-a.

Skripta ne pokreće aplikaciju, build niti pristupa bazi. Koeficijenti novih
formula nisu kalibrisani ovom analizom; to je naredna faza nakon odabira
pravila. Nisu dodavani implementacioni requirements za još neodobrene ideje.
