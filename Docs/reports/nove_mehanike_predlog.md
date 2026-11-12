# Predlog novih mehanika za ARMISKOP

Datum: 03.10.2026.

Ovo je predlog, nije implementacija. Kod, baza, requirements i dijagrami nisu
mijenjani. Svaka mehanika koja se izabere prolazi uobičajeni put: high-level
requirement piše čovjek, zatim softverski requirements, dijagrami i kod.

Izveštaj ne ponavlja ranije predloge (mobilizacija, vojna konverzija fabrika,
ratni zamor, linija snabdevanja, kombinovani rodovi) i ne dira postojeće
formule bitke, ekonomije i tržišta. Sve mehanike ispod se kače na ono što
igra već ima: države i konfederacije, gradove sa nacionalnostima, fabrike,
mapu sa ćelijama, ratove i mirovne klauzule, UN sa rezolucijama i trezorom,
sedam AI kompanija i multiplayer predloge.

Jedan potez je tri mjeseca. Iznosi su u EUR i daju red veličine; tačna
kalibracija ide tek uz konkretan requirement.

Obim: **S** je nekoliko dana rada (jedna politika i panel), **M** je novi
modul sa tabelom i stranicom, **L** dira obračun poteza na više mjesta.

## Pregled

| # | Mehanika | Tema | Obim |
|---|---|---|---|
| 1 | Diplomatski odnosi i reputacija | Diplomatija | M |
| 2 | Meka moć i svetske priredbe | Diplomatija | S |
| 3 | Svetsko javno mnjenje i mediji | Diplomatija | M |
| 4 | Međunarodni krivični sud | Diplomatija | M |
| 5 | Obaveštajna služba i magla rata | Senke | L |
| 6 | Sajber operacije | Senke | M |
| 7 | Privatne vojne kompanije | Senke | M |
| 8 | Crno tržište i šverc oružja | Senke | M |
| 9 | Politički režim i legitimitet | Unutrašnja politika | L |
| 10 | Lideri, izbori i pučevi | Unutrašnja politika | M |
| 11 | Korupcija i oligarsi | Unutrašnja politika | S |
| 12 | Referendum i mirna secesija | Unutrašnja politika | M |
| 13 | Pokret otpora u okupiranim gradovima | Unutrašnja politika | M |
| 14 | Prirodna bogatstva na mapi | Resursi | L |
| 15 | Energija, gasovodi i ucene | Resursi | M |
| 16 | Hrana, poljoprivreda i glad | Resursi | M |
| 17 | Granične utvrde i zidovi | Resursi | M |
| 18 | Obveznice, kreditni rejting i inflacija | Novac | M |
| 19 | Trgovinski blokovi i carine | Novac | M |
| 20 | Prirodne katastrofe | Živi svet | S |
| 21 | Epidemije | Živi svet | M |
| 22 | Izbeglički kampovi i humanitarni koridori | Živi svet | M |
| 23 | Nuklearni program i odvraćanje | Velike strategije | L |
| 24 | Generali i vojne akademije | Velike strategije | M |
| 25 | Hronika sveta | Velike strategije | S |

---

## Tema A: Diplomatija i uticaj

### 1. Diplomatski odnosi i reputacija

**Ideja.** Danas su države prijatelji ili neprijatelji samo kroz rat,
konfederaciju i UN glas. Fali trajno pamćenje: ko je kome pomogao, ko je
koga izdao.

**Kako radi.**

- Svaki par država ima odnos od -100 do +100. Početak je 0, susjedi na
  mapi počinju na -10.
- Događaji pomjeraju odnos: grant +5 do +15 (zavisno od udjela u budžetu
  primaoca), vraćen kredit +5, kredit koji nije vraćen -20, glas isto u UN
  +2, sankcija protiv njega -15, rat -60, potpisan mir +20, pakt o
  nenapadanju +10 dok traje.
- Odnos svaki potez pada 5% prema nuli, pa stare uvrede blijede.
- Svaka država ima i javnu **reputaciju** od 0 do 100: kršenje mirovne
  klauzule, pakta o nenapadanju ili UN rezolucije skida 10 do 25, ispunjen
  ugovor dodaje 2.
- Reputacija ulazi u postojeće sisteme: AI kompanije je koriste kao dodatak
  ocjeni kupca (niska reputacija znači veći avans), UN glasanje u običnoj
  simulaciji predlaže GM-u stav države po odnosu.

**Veze.** Krediti, mirovni sporazumi, UN glasanje, ocjena kupca kod firmi.

**Šta igrač vidi.** Matrica odnosa na stranici "Diplomatija", kartica
"Odnosi" na stranici države sa pet najboljih i pet najgorih odnosa i
istorijom događaja.

**Rizik.** Previše brojeva bez posljedice. Svaki odnos mora negdje
promijeniti cijenu, uslov ili glas, inače je ukras.

### 2. Meka moć i svetske priredbe

**Ideja.** Država može biti velika bez tenkova: domaćin olimpijade,
svjetske izložbe ili samita.

**Kako radi.**

- Svake 4 godine (16 poteza) UN otvara konkurs za priredbu: Olimpijske
  igre, Svetsko prvenstvo, Svetska izložba, Samit mira.
- Države se prijavljuju sa ponudom (iznos ulaganja). Glasaju sve članice
  UN istim sistemom kao rezolucije.
- Domaćin plaća ulaganje kroz 8 poteza. Zauzvrat: +20% infrastrukture u
  glavnom gradu, privlačnost za rođene i svjetsku selidbu na 8 poteza,
  +10 odnosa sa svim državama i bodovi **prestiža**.
- Rat domaćina u godini priredbe donosi bojkot: pola država odustaje,
  prestiž ide u minus, ulaganje propada.
- Prestiž je nova kolona na početnoj tabli pored budžeta, teritorije i poena.

**Veze.** UN glasanje, infrastruktura, svjetska selidba, odnosi.

**Rizik.** Mali. Dobar prvi korak jer daje razlog za mir bez novih
kazni.

### 3. Svetsko javno mnjenje i mediji

**Ideja.** Svaki rat ima priču. Ko ga je započeo, ko gađa gradove, ko
pušta izbjeglice.

**Kako radi.**

- Svaki aktivni rat ima **narativ** od -100 (svijet krivi stranu A) do
  +100 (krivi stranu B).
- Pomjeraju ga: ko je napadač u ratu (-30 za napadača na startu), okupacija
  grada sa većinom druge nacionalnosti, izbjeglice, gubici civila (vidi
  epidemije i katastrofe), UN rezolucija o mandatu.
- Država može platiti **medijsku kampanju** (iznos po potezu) koja pomjera
  narativ najviše 5 po potezu, sa opadajućim efektom.
- Narativ mijenja: ishod UN glasanja o sankcijama (GM vidi preporuku),
  spremnost firmi da prodaju strani koju svijet krivi (doplata 5–15%),
  priliv dobrovoljaca i dijaspore.

**Veze.** Ratovi, UN sankcije, AI kompanije, dijaspora.

**Šta igrač vidi.** Traka narativa u zaglavlju rata, sa listom događaja
koji su je pomjerili.

### 4. Međunarodni krivični sud

**Ideja.** Rat ima pravila. Kršenje ostavlja trag koji ne nestaje
potpisom mira.

**Kako radi.**

- UN rezolucijom može osnovati sud za konkretan rat.
- Tužilac (GM u običnoj, bilo koja članica UN u multiplayeru) podnosi
  optužnicu protiv države ili lidera (vidi mehaniku 10) za: okupaciju grada
  sa protjerivanjem stanovništva, napad iz demilitarizovane zone, kršenje
  prekida vatre, upotrebu nuklearnog oružja.
- Suđenje traje 4 poteza. Ishod je glas sudijskog vijeća od pet nasumično
  izabranih članica UN.
- Presuda: lider ne može potpisivati mirovne sporazume ni učestvovati na
  samitima dok je na funkciji; država plaća odštetu u UN trezor;
  reputacija -30.
- Država koja ne prizna sud izlazi iz njega, ali gubi pristup MMF
  kreditima i ekonomskoj pomoći.

**Veze.** UN rezolucije, MMF, mirovni sporazumi, lideri.

**Rizik.** Bez lidera (mehanika 10) presuda pogađa samo državu i gubi
dramu. Najbolje uvesti zajedno.

---

## Tema B: Senke

### 5. Obaveštajna služba i magla rata

**Ideja.** Danas svako vidi tačan sastav tuđe vojske. U multiplayeru to
ubija iznenađenje.

**Kako radi.**

- Važi samo u multiplayeru (u običnoj simulaciji GM vidi sve, kao i
  danas).
- Tuđa vojska se prikazuje kao procjena: kategorije u rasponima ("40–70
  tenkova"), poeni zaokruženi na hiljade.
- Svaka država ima budžet obavještajne službe po potezu. Nivo službe
  (0–5) sužava raspon za države na koje je usmjerena; najviše tri mete
  odjednom.
- **Kontraobaveštajna** služba širi raspon koji drugi vide i daje šansu
  da se otkrije tuđi agent (odnos -20, javni skandal).
- Satelit (jednokratno ulaganje, servis po potezu) daje osnovni nivo 2 na
  sve susjede, ali ga sajber napad (mehanika 6) može oboriti.
- U wizardu bitke napadač vidi procjenu, ne tačan sastav branioca, sve do
  prvog kruga.

**Veze.** Multiplayer prikaz tuđih vojski, wizard bitke, sajber operacije.

**Šta igrač vidi.** Ikonica oka pored tuđih brojki i oznaka tačnosti.

**Rizik.** Veliki obim jer dira svaki prikaz tuđe vojske. Treba jedan
centralni filter na nivou API-ja, ne logika po komponentama.

### 6. Sajber operacije

**Ideja.** Rat bez pucnja, a sa posljedicama na budžet i infrastrukturu.

**Kako radi.**

- Država kupuje **sajber kapacitet** (bodovi, opadaju 5% po potezu, kao
  XP fabrike).
- Operacije, svaka sa cijenom u bodovima i šansom uspjeha (napad prema
  odbrani mete):
  - napad na banke: meta gubi 1–3% budžeta;
  - napad na mrežu: infrastruktura jednog grada -10%;
  - napad na izbore (vidi mehaniku 10): pomjera rezultat 5%;
  - obaranje satelita: meta gubi obavještajni bonus na 2 poteza.
- Neuspjela operacija je otkrivena: odnos -30, narativ (mehanika 3) ide
  protiv napadača.
- Uspjela ostaje anonimna ako meta nema kontraobaveštajnu službu.

**Veze.** Budžet, infrastruktura, izbori, obavještajna služba, odnosi.

**Rizik.** Bez odbrane postaje porez na slabe. Pasivna odbrana treba da
raste sa infrastrukturom glavnog grada.

### 7. Privatne vojne kompanije

**Ideja.** Osma vrsta aktera: vojska za iznajmljivanje, bez zastave.

**Kako radi.**

- Na svijetu postoje dvije ili tri PVK, kao AI kompanije, sa sopstvenom
  vojskom i budžetom.
- Država potpisuje **ugovor o angažmanu**: broj poteza, cijena po potezu,
  bonus za osvojene km2.
- PVK jedinica ulazi u bitku na strani naručioca, kao UN kontingent danas:
  njeni gubici se broje njoj, ne državi.
- Država koja koristi PVK ne mora formalno biti u ratu, ali otkriće
  (obavještajna služba) to pretvara u ulazak u rat i skida reputaciju.
- PVK napušta bitku ako naručilac kasni sa ratom dva poteza, ili ako joj
  gubici pređu 40%.
- PVK kupuje oružje od istih sedam firmi, pa se takmiči sa državama za
  kapacitet.

**Veze.** Bitke (model UN kontingenta), AI kompanije, reputacija.

**Rizik.** Treba jasno pravilo ko je vlasnik okupiranog grada: uvijek
naručilac.

### 8. Crno tržište i šverc oružja

**Ideja.** UN embargo danas potpuno blokira kupovinu. U stvarnosti oružje
nađe put, samo skuplje.

**Kako radi.**

- Država pod embargom ili ograničenjem naoružanja iz mira može kupovati
  na **crnom tržištu**: samo starije modele (stanje ispod 70%), cijena
  +40–80%, isporuka u jednoj seriji posle 2–4 poteza.
- Svaka kupovina ima šansu otkrivanja (raste sa količinom). Otkriće: UN
  dobija automatski predlog rezolucije o kazni, reputacija -20, roba se
  zaplijeni ako je još na putu.
- Država posrednik (treća država koja propušta robu) zarađuje proviziju i
  dijeli rizik otkrivanja.
- AI kompanija može sama odlučiti da prodaje na crnom tržištu kad je u
  krizi (agent dobija novu opciju sa rizikom za ugled firme).

**Veze.** UN embargo, mirovna ograničenja, AI kompanije, reputacija.

**Rizik.** Može obesmisliti sankcije. Cijena i otkrivanje moraju biti
dovoljno bolni da embargo i dalje boli.

---

## Tema C: Unutrašnja politika

### 9. Politički režim i legitimitet

**Ideja.** Država danas nema unutrašnji život. Svi su isti, razlikuju se
samo po budžetu i vojsci.

**Kako radi.**

- Svaka država ima **režim**: demokratija, hibridni režim, autokratija,
  vojna hunta, teokratija. Bira se pri kreiranju.
- I **legitimitet** od 0 do 100. Raste od niske nezaposlenosti,
  infrastrukture, pobjeda i priredbi. Pada od izgubljenih gradova,
  korupcije, gladi, okupacije glavnog grada.
- Režim mijenja pravila:
  - demokratija: +10% poreza (povjerenje), izbori na 16 poteza, rat bez
    UN mandata skida legitimitet;
  - autokratija: -10% poreza, bez izbora, legitimitet pada brže od
    nezaposlenosti, lakše guši otpor;
  - hunta: jeftinija vojska, nema MMF kredita, svaki potez šansa puča;
  - teokratija: vezana za nacionalnost, jača kohezija, slabiji odnosi sa
    drugima.
- Legitimitet ispod 20 otvara krizu: pad vlade, puč ili građanski rat
  (podjela države po nacionalnosti, slično konfederaciji i ustanku).

**Veze.** Porez gradova, nezaposlenost, nacionalnosti, ustanak, UN.

**Rizik.** Najveći obim u ovoj temi. Uvoditi režim tek kad postoji jasan
izvor legitimiteta koji igrač može da pomjeri.

### 10. Lideri, izbori i pučevi

**Ideja.** Država dobija lice. Lider ima ime, godine i osobine.

**Kako radi.**

- Svaka država ima lidera sa 2–3 osobine iz liste: Jastreb (+5% ATK u
  bitkama koje država započne, -10 odnosa sa susjedima), Golub (mir
  košta manje reputacije), Tehnokrata (fabrike -10% XP pada), Populista
  (+legitimitet, -budžet), Paranoik (bolja kontraobaveštajna, gori
  odnosi), Korumpiran (vidi mehaniku 11).
- Lider stari. Svaki potez posle 65 godina ima šansu smrti; nasljednika
  bira režim (izbori, partija, hunta).
- U demokratiji izbori na 16 poteza: šansa vladajuće strane zavisi od
  legitimiteta i ekonomije zadnja 4 poteza. Pobjeda opozicije mijenja
  osobine lidera.
- Puč: u huntama i državama sa niskim legitimitetom, vojska sa najviše
  poena može preuzeti vlast. Novi lider ima osobinu Jastreb.
- Atentat je obavještajna operacija sa vrlo malom šansom i ogromnom
  cijenom otkrića.

**Veze.** Režim, sud (presuda pogađa lidera), sajber (izbori), bitke.

**Šta igrač vidi.** Portret (inicijali kao amblem države), osobine,
istorija vlada na stranici države.

### 11. Korupcija i oligarsi

**Ideja.** Novac ne stiže sav tamo gdje je poslat.

**Kako radi.**

- Država ima **korupciju** od 0 do 50%. Toliki dio svake investicije u
  infrastrukturu, fabrike i modernizaciju nestaje bez efekta.
- Korupcija raste sa veličinom budžeta, ratom i liderom sa osobinom
  Korumpiran; pada sa **antikorupcijskom agencijom** (trošak po potezu)
  i demokratijom.
- Oligarsi: tri najveće fabrike države mogu dobiti vlasnika oligarha koji
  daje kredite državi bez kamate, ali traži da država kupuje od određene
  AI firme ili ne uvodi nove poreze.
- Antikorupcijska kampanja smanjuje korupciju, ali oligarh može
  finansirati opoziciju (izbori) ili puč.

**Veze.** Fabrike, infrastruktura, AI kompanije, lideri, režim.

**Rizik.** Mali u kodu, jer je to množilac na postojeće troškove.

### 12. Referendum i mirna secesija

**Ideja.** Danas se teritorija mijenja samo ratom, mirom ili podjelom na
konfederaciju. Fali mirni put.

**Kako radi.**

- Grupa gradova u kojima jedna nacionalnost ima više od 60% može
  zatražiti **referendum** (u multiplayeru igrač sa tom nacionalnošću, u
  običnoj GM).
- Država odlučuje: dozvoli, zabrani ili ponudi autonomiju.
- Dozvoljen referendum: glasa stanovništvo po nacionalnostima, svaka
  nacionalnost glasa prema odnosu svoje države i države domaćina. Uspjeh
  pravi novu državu na tim ćelijama, bez rata, uz zvanične granice.
- Zabrana: legitimitet -10, šansa ustanka (postojeća mehanika ustanka sa
  nižim pragom).
- Autonomija: gradovi plaćaju 50% poreza centru, zadržavaju ostalo, nema
  secesije 16 poteza.
- UN može rezolucijom zatražiti referendum ili priznati ishod.

**Veze.** Nacionalnosti, ustanak, mapa, UN, konfederacije.

**Rizik.** Raspad države jednim klikom. Prag i vrijeme čekanja moraju
biti visoki.

### 13. Pokret otpora u okupiranim gradovima

**Ideja.** Okupiran grad danas samo daje 30% prihoda. Treba da pruža
otpor dok traje rat, ne tek posle izgnanstva.

**Kako radi.**

- Svaki okupiran grad ima **otpor** od 0 do 100, srazmeran udjelu
  stanovnika koji nisu nacionalnost okupatora.
- Otpor raste svaki potez okupacije, brže ako matična država šalje
  podršku (novac kroz granicu) i ako je grad blizu fronta.
- Otpor smanjuje prihod okupatora još više (do 0%), jede jedinice:
  garnizon u gradu gubi 1–2% naoružanja po potezu ako je otpor iznad 50.
- Okupator može uložiti u **garnizon** (vezuje jedinicu za grad) ili
  **represiju** (brzo spušta otpor, ali iseljavanje, narativ i sud).
- Otpor iznad 90 oslobađa grad: vraća se matičnoj državi kao da se front
  povukao.

**Veze.** Okupacija, nacionalnosti, iseljavanje iz okupacije, narativ,
sud.

**Rizik.** Mijenja trajanje ratova. Treba da bude sporo: pun ciklus
najmanje 8 poteza.

---

## Tema D: Resursi i infrastruktura sveta

### 14. Prirodna bogatstva na mapi

**Ideja.** Danas je svaki km2 isti. Neki treba da vrijede rat.

**Kako radi.**

- Pri generisanju mape dio ćelija dobija resurs: nafta, gas, rude, retki
  metali, plodno zemljište, voda. Deterministički, po seed-u mape.
- Država koja zvanično drži ležište dobija prihod po potezu, a okupator
  30% (isti princip kao gradovi).
- AI kompanije trebaju resurse za proizvodnju: tenkovi i oklopna vozila
  rude, avioni i PVO retke metale. Firma kupuje resurs od država; skup
  resurs podiže trošak proizvodnje i cijenu na marketu.
- Embargo na resurs (UN ili bilateralan) može zaustaviti cijelu
  kategoriju kod jedne firme.
- Ležišta se iscrpljuju: svako ima zalihu u potezima eksploatacije.

**Veze.** Mapa, okupacija, AI kompanije (trošak proizvoda), UN sankcije.

**Šta igrač vidi.** Sloj "Resursi" na mapi, kartica resursa na stranici
države, cijene resursa na marketu.

**Rizik.** Veliki obim, jer ulazi u troškove firmi. Može se uvesti u
dvije faze: prvo samo prihod, pa veza sa firmama.

### 15. Energija, gasovodi i ucene

**Ideja.** Energija je poluga. Ko drži gasovod, drži komšiju.

**Kako radi.**

- Svaki grad troši energiju srazmerno stanovništvu i fabrikama.
- Država proizvodi energiju iz ležišta (mehanika 14) ili elektrana
  (gradi se u gradu kao fabrika).
- Manjak se uvozi **gasovodom**: država gradi vod kroz ćelije, dogovara
  cijenu sa izvoznikom (ugovor kao kredit, kroz multiplayer predlog).
- Tranzitna država naplaćuje taksu i može zatvoriti ventil. Zatvoren
  ventil: fabrike rade na 50%, porez pada, legitimitet pada.
- Bitka na ćelijama gasovoda prekida protok dok traje.

**Veze.** Mapa, fabrike, porez, multiplayer predlozi, bitke.

**Rizik.** Potrebna je jednostavna mrežna logika (put kroz ćelije), koju
mapa već djelimično ima za povezanost.

### 16. Hrana, poljoprivreda i glad

**Ideja.** Stanovništvo raste bez obzira na hranu. Blokada i rat ne
izazivaju glad.

**Kako radi.**

- Plodne ćelije i seoska područja oko gradova proizvode hranu.
- Svaki stanovnik troši jedinicu hrane po potezu. Višak se izvozi, manjak
  uvozi preko trgovine (mehanika 19).
- Bez hrane: rođeni padaju na nulu, smrtnost raste do 2%, svjetska
  selidba iz tog grada raste, legitimitet pada.
- Rat na plodnim ćelijama prepolovljava žetvu. Suša (mehanika 20) isto.
- UN ekonomska pomoć može biti u hrani: isporuka umjesto novca.

**Veze.** Stanovništvo, smrtnost, selidba, UN pomoć, katastrofe.

**Rizik.** Mijenja demografiju svih simulacija. Dodati prekidač po
simulaciji.

### 17. Granične utvrde i zidovi

**Ideja.** Mir je vrijeme za pripremu. Država gradi liniju odbrane.

**Kako radi.**

- Na svojim ćelijama uz granicu država gradi **utvrđenje** četkom na mapi
  (kao demilitarizovana zona). Cijena po ćeliji i nivou (1–3).
- Bitka čija zona prelazi preko utvrđenja daje odbrani dodatni množilac
  na kopneni DEF, po udjelu utvrđenih ćelija u zoni (nezavisno od
  postojećeg utvrđenja na sopstvenoj teritoriji).
- Utvrđenje se troši: svaki krug bitke u zoni skida nivo.
- **Zid** je posebna vrsta: ne daje borbeni bonus, ali sječe selidbu i
  izbjeglice preko granice na 10%. Narativ i odnosi sa susjedom padaju.
- Održavanje 1% investicije po potezu, kao infrastruktura.

**Veze.** Mapa, bitka (samo kao množilac na ulazu), selidba, izbjeglice.

**Šta igrač vidi.** Srafirana linija na mapi i u wizardu bitke.

---

## Tema E: Novac

### 18. Obveznice, kreditni rejting i inflacija

**Ideja.** Država danas ima budžet i kredite od drugih država. Fali tržište
duga i štampanje novca.

**Kako radi.**

- Država izdaje **obveznice**: iznos, rok (4–20 poteza), kamata koju
  određuje rejting.
- **Rejting** (AAA do D) računa se iz duga prema prihodu, istorije
  plaćanja kredita i ugovora sa firmama, rata i legitimiteta.
- Kupci obveznica su druge države, AI kompanije sa viškom novca i UN
  trezor. Kupac dobija kamatu svaki potez.
- Država može **štampati novac**: dobija budžet odmah, ali sve cijene
  koje plaća (oružje, infrastruktura, fabrike) rastu za stopu
  inflacije, a porez realno pada.
- Bankrot: država ne plati kupon, rejting pada na D, kupci gube novac,
  MMF dobija automatski predlog kredita sa uslovima (smanjenje vojske).

**Veze.** Budžet, krediti, MMF, AI kompanije (ulaganje viška), UN.

**Rizik.** Inflacija dira svaku cijenu. Uvoditi kao množilac po državi
na jednom mjestu, ne po formuli.

### 19. Trgovinski blokovi i carine

**Ideja.** Države danas trguju samo oružjem i novcem. Fali roba.

**Kako radi.**

- Fabrike proizvode **robu** (apstraktnu, jedna jedinica po radniku) koju
  država izvozi. Prihod fabrike zavisi od pristupa tržištima.
- Države potpisuju **trgovinske sporazume**: slobodna trgovina, carinska
  unija (zajednička carina prema trećima), embargo.
- Carina prema drugoj državi smanjuje njen izvozni prihod i daje
  carinski prihod uvozniku.
- Konfederacija je automatski carinska unija.
- Blok sa više država daje svakoj članici bonus profita fabrika (veće
  tržište), pa je trgovinski savez razlog za mir.

**Veze.** Fabrike, konfederacija, UN sankcije, odnosi, multiplayer predlozi.

**Rizik.** Dira profit fabrika. Početna vrijednost bez sporazuma mora
dati isti profit kao danas, da postojeće simulacije ne prsnu.

---

## Tema F: Svet koji živi sam

### 20. Prirodne katastrofe

**Ideja.** Svijet ne čeka igrača. Zemljotres ne pita ko je u ratu.

**Kako radi.**

- Svaki potez ponovljiva šansa (seed simulacije i poteza, kao rođeni)
  za katastrofu: zemljotres, poplava, suša, požar.
- Zemljotres: grad gubi 20–50% infrastrukture i jednu fabriku nivo.
  Poplava: susjedni gradovi gube infrastrukturu i žetvu. Suša: hrana -50%
  u regionu na 4 poteza.
- UN dobija automatski predlog hitne pomoći. Država koja pomogne dobija
  odnos +15 sa pogođenom.
- Prekid vatre zbog katastrofe je nova vrsta mirovne klauzule.

**Veze.** Infrastruktura, fabrike, hrana, UN pomoć, odnosi, mir.

**Rizik.** Mali. Treba prekidač i podešavanje učestalosti po simulaciji.

### 21. Epidemije

**Ideja.** Migracija danas samo pomjera ljude. Može da pomjeri i bolest.

**Kako radi.**

- Bolest izbija u gradu (šansa po potezu, veća u gradovima sa niskom
  infrastrukturom i velikom gustinom).
- Širi se istim kanalima kao selidbe: unutar države, svjetska selidba,
  iseljavanje iz okupacije i izbjeglice. Što je veći tok ljudi, veća
  šansa prenosa.
- Zaražen grad: smrtnost +0.5–2%, radnici -20%, porez pada.
- Mjere: karantin (zaustavlja selidbu iz grada, -30% poreza), bolnice
  (ulaganje), vakcina (istraživanje koje može kupiti od AI firme ili
  dobiti kroz UN).
- Vojska u bitki u zaraženoj zoni gubi efikasnost.

**Veze.** Kanali selidbe, smrtnost, porez, UN, bitke.

**Šta igrač vidi.** Sloj "Zaraza" na mapi i graf zaraženih u statistici.

### 22. Izbeglički kampovi i humanitarni koridori

**Ideja.** Iseljavanje iz okupacije danas ide samo u matičnu državu.
Rat treba da pravi izbjeglice koje traže utočište svuda.

**Kako radi.**

- Svaki krug bitke u zoni sa gradom pravi izbjeglice (udio stanovništva
  srazmeran intenzitetu kruga).
- Izbjeglice idu u susjedne države, ne samo matičnu. Država primalac
  bira: otvori granicu, otvori **kamp** ili zatvori.
- Kamp drži izbjeglice bez rada (trošak po glavi), UN može finansirati
  kamp iz trezora.
- Izbjeglice u otvorenoj državi postaju stanovnici sa svojom
  nacionalnošću (nacionalnost se ne mijenja), pa vremenom mijenjaju
  sastav gradova.
- **Humanitarni koridor** je mirovna klauzula: zona na mapi kroz koju
  bitka ne smije prelaziti dok traje evakuacija.

**Veze.** Bitke, nacionalnosti, selidba, UN trezor, mirovne klauzule,
narativ, zidovi.

---

## Tema G: Velike strategije

### 23. Nuklearni program i odvraćanje

**Ideja.** Oružje koje se ne koristi, a mijenja sve odluke.

**Kako radi.**

- Država pokreće **nuklearni program**: istraživanje kroz 12–20 poteza,
  skupo, vidljivo drugima preko obavještajne službe.
- UN može usvojiti režim neširenja: članice koje pokrenu program dobijaju
  automatske sankcije. Inspekcije su UN mjera.
- Država sa bombom ima **odvraćanje**: protiv nje se ne može otvoriti
  bitka na njenoj zvaničnoj teritoriji bez posebne potvrde (u
  multiplayeru oba igrača).
- Upotreba je jednokratna i katastrofalna: grad gubi 80% stanovništva i
  svu infrastrukturu, sve bitke u zoni se zamrzavaju, reputacija pada na
  0, sud automatski otvara postupak, svijet automatski glasa o ratu
  protiv upotrebnika.
- Druga strana sa bombom može uzvratiti, pa uzajamno uništenje završava
  simulaciju za obje.

**Veze.** UN, obavještajna služba, bitke, sud, reputacija.

**Rizik.** Može srušiti igru. Treba prekidač po simulaciji i vrlo visoka
cijena programa.

### 24. Generali i vojne akademije

**Ideja.** Danas je vojska skup stackova. Fali čovjek koji vodi.

**Kako radi.**

- Država gradi **vojnu akademiju** u gradu. Akademija svakih nekoliko
  poteza daje generala sa imenom i 1–2 osobine.
- Osobine: Tenkista (+manevarska snaga), Branilac (+DEF na sopstvenoj
  teritoriji), Logističar (manji gubici pri povlačenju), Vazduhoplovac
  (+AIR fond), Hrabar (veći faktor sreće u oba smjera).
- General se dodjeljuje vojsci ili jedinici. Bitka u kojoj učestvuje
  daje mu iskustvo; posle 5 bitaka dobija novu osobinu.
- General može poginuti u bitki koju strana izgubi (mala šansa) ili
  biti zarobljen; zarobljen general je predmet razmjene u mirovnom
  sporazumu (nova klauzula).
- Ratni heroj (general sa 3 osobine) diže legitimitet i može postati
  lider (mehanika 10), ili izvesti puč.

**Veze.** Vojske, bitke (množioci na ulazu), mirovne klauzule, lideri.

**Šta igrač vidi.** Kartica generala na stranici vojske i u detalju
bitke.

### 25. Hronika sveta

**Ideja.** Svaki potez je istorija. Igra treba da je ispriča.

**Kako radi.**

- Posle svakog poteza generiše se **hronika**: novinska strana sa
  naslovima iz stvarnih događaja (počela bitka, pao glavni grad, usvojena
  rezolucija, firma lansirala model, izbori, katastrofa).
- Naslovi se biraju po važnosti (veliki pomak fronta, gubitak grada,
  promjena prvog mjesta na tabeli poena) iz šablona sa imenima država,
  gradova i lidera. Bez jezičkog modela, deterministički.
- Svaka država ima i svoje novine sa propagandnim tonom: ista bitka je
  "herojska odbrana" ili "oslobođenje" zavisno od strane.
- Arhiva hronike je kartica "Istorija" na početnoj tabli simulacije, sa
  pretragom po državi i godini.
- Na kraju simulacije: izvoz hronike kao knjige (PDF) sa mapama ključnih
  trenutaka.

**Veze.** Sve što već postoji: ratovi, UN, firme, gradovi, statistika.
Ne mijenja nijedno pravilo.

**Rizik.** Najmanji u cijelom izvještaju, a daje igri najviše
atmosfere. Dobar kandidat za prvi korak.

---

## Kako se kombinuju

Neke mehanike rade najbolje u paru:

- **Lideri, režim i korupcija** (9, 10, 11) čine jednu cjelinu unutrašnje
  politike. Lideri sami su dovoljni za prvu verziju.
- **Odnosi, narativ i sud** (1, 3, 4) daju diplomatiji pamćenje.
  Odnosi idu prvi.
- **Resursi, energija i hrana** (14, 15, 16) dijele isti sloj na mapi.
  Resursi idu prvi.
- **Katastrofe, epidemije i izbjeglice** (20, 21, 22) koriste postojeće
  kanale selidbe i ne traže nove ekonomske formule.
- **Obavještajna, sajber i PVK** (5, 6, 7) imaju smisla uglavnom u
  multiplayeru.

Najjeftiniji ulaz sa najviše efekta: hronika sveta (25), priredbe (2),
katastrofe (20) i diplomatski odnosi (1). Nijedna od njih ne mijenja
postojeću formulu.
