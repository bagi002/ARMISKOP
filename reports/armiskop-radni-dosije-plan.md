# Novi frontend ARMISKOP-a · Radni dosije

**Prijedlog za #623.** Polazište je izdanje 2.0.0 i `dev` na `9de54995`. [Otvori Terenski atlas](./armiskop-terenski-atlas/index.html) · [Otvori Radni dosije](./armiskop-radni-dosije-prototip.html).

## Presuda o prethodnom redizajnu

U 2.0 su korisni pouzdaniji fokus, povratne putanje, stanje učitavanja i razlika između SP-a, MP-a i sačuvanog GM-a. To su temelji koje treba prenijeti u sljedeći dizajn. Niz važnih ekrana i dalje ima istu osnovnu konstrukciju: zaglavlje, kartice sa pokazateljima, zaglavlje taba, zatim niz odjeljaka ili fioka. Igrač i dalje mora sam pronaći odluku usred izvještaja. Zbog toga zajednički tokeni i prolazni testovi nisu bili dovoljni da se zaključi da je kompozicija uspjela.

Izvor nalaza su pregled normalnih ulaznih komponenti na navedenom commitu, prethodni statički prikazi i povratna informacija #620. Primjeri u prototipu su izmišljeni. U ovoj fazi nije pokrenuta igra i ne tvrdi se da je pregledan svaki scenario uživo.

| Površina | Šta konkretno stvara problem u 2.0 | Odluka za novi prikaz |
| --- | --- | --- |
| Odnosi u Mojoj državi | `StateSectionView` montira karticu raspuštanja prije cijelih Odnosa. `ConfederationDissolutionCard` prikazuje dugačke uslove i poslije završetka. `RelationsWorkspace` zatim stavlja dva velika pregleda prije registra i detalja, koji već jesu mjesto na kojem se radi. | Registar i konkretan dosije počinju odmah. Hitna odluka je sažet red i odredište. Završeni pravni posao se čita u arhivi. [Ulaz](../frontend/src/components/state/StateSectionView.jsx#L55) · [Raspuštanje](../frontend/src/components/confederation/ConfederationDissolutionCard.jsx#L101) · [Odnosi](../frontend/src/components/diplomacy/relations/RelationsWorkspace.jsx#L46) |
| Ministarstvo odbrane | U Vladi se resor otvara preko iste fioke širine do 560 px kao i brze radnje. U fioku slijede nosilac, dozvola premijeru, rastuća lista smjernica, uređivači i istorija. Podaci o mandatu i posljedici su prostorno razdvojeni, iako ih igrač treba uporediti. | Puna stranica resora s pregledom odluka, konfiguracijom i izvještajem. Smjernica pod uređivanjem i rezultat izmjene prikazani su istovremeno. [Fioka](../frontend/src/components/government/MinistryDrawer.jsx#L32) · [Mandat](../frontend/src/components/government/mandate/MandateSection.jsx#L29) · [Širina](../frontend/src/styles/ui-kit-overlay.css#L40) |
| Ekonomija | Četiri KPI kartice i upozorenje stoje pred navigacijom, a Tok novca slaže prošlu potrošnju, dvije liste, godišnji grafikon i knjigu. Prečice su popravljene, ali zavisnost između raspoloživog novca, sljedećeg salda, obaveza i radnje još se mora rekonstruisati. | Obračun prikazuje jednadžbu, pregled dospjelih stavki i jednu relevantnu radnju. Detalj iznosa u inspektoru. Knjiga i dugoročni grafikon su namjenski prikazi. [Ekonomija](../frontend/src/components/state/StateEconomyTab.jsx#L91) · [Tok novca](../frontend/src/components/state/economy/StateMoneyFlowView.jsx#L29) |
| SP i obični MP meni | `play` je u praksi katalog postojećih ruta iz GM strukture uz šest istaknutih ulaza i dva skrivanja. Moji gradovi i Gradovi, kao i Moje vojske i Vojske, traže pamćenje gdje je koji opseg. Nema prirodnog bloka iz kojeg se u kontekstu postojeće države nalaze ekonomija, kabinet i odbrana. | Organizacija po namjeri i jasan izbor opsega u registru. Sve postojeće destinacije imaju novo mjesto, prečicu ili poveznicu. [Meni](../frontend/src/utils/simulationNavigation.js#L47) |
| Vlada, vojni market i registri | U kabinetu raspored sjedišta vodi pogled na portrete, dok aktivne odluke imaju drugi tok. U kartičnom marketu prvi red na 1366 × 768 može prikazati ilustracije i statistike prije cijene i narudžbe. Registri se razlikuju po načinu prelaska iz reda u detalj. | Kabinet po odgovornosti, market kao uporedni registar ponuda, jedinstven odabir i povratak. [Vlada](../frontend/src/components/government/StateGovernmentTab.jsx) · [Kartica ponude](../frontend/src/components/market/WeaponOfferCard.jsx) |

## Vizuelni pravac

### Terenski atlas · preporuka za novu skicu

Terenski atlas zasniva izgled na reljefu Jugoistočne Evrope. Pogled ostaje na karti pri ulasku u partiju, a desna strana pokazuje odluke i rokove. Prva odluka otvara konkretan predmet. Odnosi prelaze u mirniju, tipografski jasnu radnu stranicu s registrom i pregovorima. Ekonomija i Odbrana imaju vlastite kompozicije opisane niže. Njihovi radni podaci dobijaju široku, ravnu podlogu. Prigušen kartografski jezik ostaje na oznakama, ravnim razdjelnicama, bloku rokova i naslovima.

| Dio | Izvedba u Terenskom atlasu |
| --- | --- |
| SP i obični MP | Karta zauzima većinu Središta. Desno su radnje po roku. Pet stalnih ulaza čini navigaciju, a kraj poteza ili spremnost je u gornjoj traci. Poziv iz depeše vodi na predmet i povratak vraća prethodni kontekst. |
| Odnosi | Država i status su u lijevom registru. Tema, posljedica i rok stoje uz radnju u dosijeu. Završeni sporazumi i raspuštanja imaju arhivu. |
| Ekonomija | Riznica i promjena salda čitaju se kao obračun. Prihod, dospjeli rashod i saldo imaju vlastite kolone. Knjiga i izvještaji su dublji prikazi. |
| Odbrana | Cijela stranica resora otvara smjernicu uz trenutno stanje i nacrt. Izvještaj i istorija imaju prostor izvan uređivača. |

Paleta koristi skoro crni ugalj `#161813`, tamnu maslinastu `#22251C`, izdignutu površinu `#2D3125`, tekst boje slonovače `#F0EDDF` i zagasiti oker `#DEC27D` kao rijedak signal za komandu ili selekciju. Rizik se označava tekstom i zasebnom bojom. Postojeći Source Serif 4 služi glavnom naslovu, a Source Sans 3 čitljivim tabelama, dugmadima i oznakama. Standardni Štab već koristi maslinaste tonove prema REQ-002. Promjena se mora vidjeti u prostoru karte i toku od odluke do posljedice i pri poređenju bez boje. Reljef skice potiče iz javnog kartografskog skupa [Natural Earth – Shaded Relief](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-shaded-relief/comment-page-1/).

| Proučeni primjer | Šta vrijedi prenijeti kao princip |
| --- | --- |
| WARNO, Army General | Reljef ostaje vidljiv dok se predmet analizira. Pet stalnih ulaza i kabinet zadržavaju vlastite forme ARMISKOP-a. [Ekran kampanje](https://playcraft.space/gallery/warno/army-general-enemy-attacking/) · [Dnevnik studija](https://store.steampowered.com/news/app/1611600/view/3664291872799881958) |
| Victoria 3 | Trgovinu, cijene i prevoz lakše je analizirati u istom radnom kontekstu. Njihov UX tim je premjestio izvještaj o cijenama bliže tržištu. Koristiti tu logiku za obračun i posljedicu pregovora. [Prikaz tržišta](https://playcraft.space/gallery/victoria-3/moroccan-market-trade-routes/) · [Dnevnik UX izmjena](https://www.paradoxinteractive.com/games/victoria-3/news/dev-diary-74-ux-improvements) |
| Falling Frontier | Namjenska stranica povezuje izbor i red rada. To je koristan primjer za vezu liste smjernica i izdvojenog uređivača Odbrane. [Prikaz kolonije i mornarice](https://playcraft.space/gallery/falling-frontier/titan-colony-panel-navy/) |
| Against the Storm | Studio je kroz povratnu informaciju utvrdio da je minimalistički plavi redizajn izgubio dio prepoznatljivog karaktera. Pregled pravca treba raditi sa popunjenim ekranom i pokazati posao koji igrač obavlja. [Osvrt studija na redizajn](https://eremitegames.com/rationing-update/) |

### Radni dosije · bakarna alternativa

Radni dosije je tamni identitet vojne strategije, inspirisan operativnim kartama i štampanim izvještajima. Tamni grafit pokriva cijelu aplikaciju, od komandnog okvira do radnog lista. Aktivna površina dobija topliji ton uglja, a bakar označava komandu, fokus i rub odabranog reda. Vijesti i proračuni ostaju pribrani, a karta, rasprava ili priprema poteza su mjesta za izraženiji vizuelni potpis. Odnosi čitaju poput pregovaračkog zapisnika. Ekonomija koristi strogu numeričku kompoziciju knjige javnih finansija. Odbrana ima radnu površinu s uporednim prikazom odluke. Na ulaznim ekranima karakter dolazi iz originalnih kartografskih otisaka, isohipsi i nijansi bakra, uz lokalne resurse. Vlasnik je odbacio svijetlu podlogu i plavu dominantu. U prvoj probi radne površine ostaju tamne.

Razmotreni izvori jezika su tematski atlas, državni budžetski izvještaj, diplomatski zapisnik, saobraćajni red vožnje, novinska prelomnica, tipografski sistem registara i topografski otisak. Iz njih preuzimamo kompoziciju, razdjelnice i disciplinu poravnanja. 3D prijedlog iz `ui-ux-pro-max` ostavljamo van radnih ekrana, a zadržavamo obrazac lista–detalj. Vizuelni potpis treba potvrditi i na gusto popunjenom ekranu, ne samo na ulaznom naslovu.

| Uloga | Prijedlog | Primjena |
| --- | --- | --- |
| Okvir | `#131211` | Navigacija i kontekst partije |
| Radna podloga | `#191816` | Tamni grafit za glavne stranice |
| Odabrana površina | `#25221F` | Dosije, radna sekcija, forma |
| Tinta | `#F1E7D9` | Tekst na tamnoj podlozi |
| Prigušena tinta | `#C5B9AC` | Sekundarni podaci |
| Primarna radnja | `#E28C63` s tekstom `#201610` | Jedna primarna komanda u radnom kontekstu |
| Fokus i izbor | `#F0A77F` | Fokus, odabrani red i aktivna oblast |
| Statusi | Dobro `#ACD0A5`, pažnja `#E8BD78`, opasnost `#FFA8A4` | Svaki status ima naziv. Boje država i karte zadržavaju značenje iz scenarija. |

Parovi osnovnog teksta, pomoćnog teksta i primarne radnje prelaze 4,5:1 u proračunu ravnih podloga. Stvarne forme, mapa, fokus i izvedene teme ponovo se mjere pri implementaciji.

Za Standardnu temu predložena veličina radnog teksta je 15 px uz prored oko 1,45, tabele 14 px i naslovi stranica 30–42 px na desktopu. Naslovi nose serif, radne kontrole i brojevi sans s tabularnim ciframa. Kandidati su lokalni Source Serif 4 i IBM Plex Sans. IBM Plex Sans ulazi tek poslije provjere licence, mase i slova srpske latinice. Uzorak koristi lokalne postojeće fontove gdje su dostupni. Kratke oznake nisu dekorativni nadnaslovi, a informacija o statusu ima tekst i po potrebi ikonu. Roza dobija zasebno izvedene tamne površine i akcente, s istim mjerama za kontrast i fokus. Igra i fontovi ostaju samostalni na LAN-u.

Kretanje ima tri uloge. Brza radnja daje povratnu informaciju za 100–150 ms, inspektor čuva osjećaj odakle je otvoren kroz oko 180–240 ms, a jasno obilježen prelaz poteza može imati jedan izražajniji trenutak od oko 300–450 ms. Fokus, rezultat i poruka se prikazuju odmah. Operativni ekrani ne čekaju niz ulaznih animacija. Ulazni meni može imati miran originalni kartografski kadar.

## Nova organizacija igre

### SP i obični MP

Stalna gornja traka nosi partiju, izabranu državu, datum i potez, budžet, depeše i pauzu. Završetak ili spremnost za potez uvijek su na istom mjestu. Stalni meni ima pet odredišta. Detalji i radnje neke oblasti ne pune globalnu traku.

| Ulaz | Unutra | Šta se dešava sa starim stavkama |
| --- | --- | --- |
| Središte | Odluke tog poteza, posljednji događaj, povratak posljednjem poslu | Depeše otvaraju konkretan predmet. Hronika ostaje izdvojeno čitanje s direktnim ulazom iz novog poteza. |
| Mapa | Karta, slojevi, izbor i detalj države, grada ili jedinice | Grad, država i jedinica zadržavaju svoje dosijee i povratak na kameru. |
| Država | Pregled države · Ekonomija · Vlada · Odnosi · Teritorija | Moja država se podrazumijeva. Gradovi i Fabrike su u Teritoriji. Narod i obrazovanje su u Pregledu i Teritoriji prema postojećem sadržaju. Vlada vodi na resore. |
| Vojska | Moje vojske · Ratovi i bitke · Nabavka · Odbrana | Moje/Sve je opseg registra uz postojeća prava. Vojni market je Nabavka. Odbrana je isti resor kao iz Vlade. |
| Svijet | Države · Gradovi · Obrazovanje · Diplomatija · UN · Statistika · Hronika | Univerziteti i Inženjeri su imenici u Obrazovanju. Kompanije i Fabrike ostaju dostupne na postojećim putanjama i pojavljuju se u imeniku samo gdje uloga već ima pristup. |

Posmatrač bez države ostaje u čitljivom pregledu svijeta. Promjena države osvježava radni prostor, a važeći izbor ostaje kad je primjenjiv. GM zadržava alate u odvojenom profilu koji se prebacuje kad dođe njegov red migracije. Posebno mapirati stare tipke 1–9, M i ulaze iz tutorijala prije promjene prečica. Svaka postojeća ruta mora imati središnje definisano odredište. Vidljive nazive i poredak potvrditi probom 12 zadataka s igračem prije zamjene cijelog menija.

### Moja država i Teritorija

Pregled daje ime i stanje izabrane države, odluke koje pripadaju toj državi te ulaze u Ekonomiju, Vladu, Odnose i Teritoriju. Teritorija povezuje gradove, fabrike i postojeće teritorijalne radnje. Stanovništvo i obrazovanje imaju prepoznatljivu putanju iz Pregleda ili Teritorije. Povratak iz grada vraća izabrani opseg, a stari linkovi do sekcija ostaju funkcionalni tokom migracije. Provjeriti tuđu državu, članicu konfederacije i državu bez teritorije. Zajednički okvir i Teritorija mogu izaći uz postojeće detaljne prikaze. [Tiket #653](https://github.com/bagi002/ARMISKOP/issues/653).

### Odnosi

```text
Moja država / Odnosi                              [Nova ponuda]
[Države] [Pregovori 2] [Sporazumi] [Ambasade] [Arhiva]
┌ Registar država ──────────┬ Dosije odabrane države ───────────────┐
│ Traži   [Svi] [Čeka mene]  │ Rumunija                     +24     │
│ Rumunija · čeka odgovor   │ Trgovinski sporazum · rok 11. potez   │
│ Mađarska · odbijeno       │ 1–2 rečenice posljedice                │
│ Bugarska · aktivan savez  │ [Pregledaj i odgovori]                 │
│                           │ Aktivni sporazumi  |  Istorija       │
└───────────────────────────┴───────────────────────────────────────┘
```

Registar ima pretragu, status, sortiranje i vidljivo izabrani red. Pregovori razdvajaju čeka mene, čeka drugi odgovor i završeno. Dosije prvo pokazuje strane, rok, status i neposrednu posljedicu. Mjere, raspodjela, glasanje i postojeći dokumenti otvaraju se unutar dosijea. Nepovratna potvrda tek poslije pregleda. Aktivno raspuštanje ostaje dostupan posao. Za primijenjeno raspuštanje u redovnom prikazu ostaje najviše sažetak s vezom u arhivu. Iz stare adrese s `panel`, `with` i `from` otvara se isti kontekst. Posebno provjeriti članicu, vođu KF, tuđu državu i stanje bez ponuda.

### Ekonomija

```text
Moja država / Ekonomija                     [Raspodjela budžeta]
[Obračun] [Raspodjela] [Knjiga] [Dugovi] [Konfederacija kada postoji]
Riznica       + Očekivani prilivi    − Dospjela plaćanja     = Poslije
28,4 mil.       6,1 mil.              36,0 mil.              −1,5 mil.
┌ Obaveze za sljedeći potez ─────────┬ Šta stvara manjak ───────────┐
│ Ugovor                 18,0 mil.  │ Koja kasa i koji rok        │
│ Održavanje              9,3 mil.  │ [Pregledaj raspodjelu]      │
│ Dospjeli kredit         8,7 mil.  │ Odabrana stavka / istorija  │
└───────────────────────────────────┴───────────────────────────────┘
```

Brojevi u prototipu su ilustrativni. Obrasci koriste samo raspoložive podatke i označavaju procjenu, potvrđen obračun i nedostupno. Posljedica je neposredno uz radnju. Raspodjela prikazuje sadašnje izdvajanje, nacrt, razliku i kasu iz koje radnja ide. Nacrt ostaje pri predviđenom prebacivanju pogleda, a napuštanje ga jasno potvrđuje kad treba. Knjiga ima vrstu, godinu i red; grafikonu je mjesto uz istraživanje istorije. Jedinstven put za kredite i obaveze. U federacijama posebno provjeriti čije se sredstvo prikazuje, čime se smije upravljati i kako postojeći read-only ulazi objašnjavaju ograničenja.

### Ministarstvo odbrane

```text
Država / Vlada / Ministarstvo odbrane                   Mandat aktivan
Ministar / v.d.       Raspoloživa kasa       Odluke koje me čekaju
[Pregled] [Mandat] [Potrošnja] [Izvještaj] [Istorija]
┌ Smjernice i obaveze ──────────────┬ Rad na odabranoj smjernici ──┐
│ Spremnost i popuna               │ Sadašnje pravilo             │
│ Nabavka i zalihe                 │ Nacrt i budžetsko ograničenje│
│ Organizacija                     │ Postojeća procjena učinka    │
│ Odluke za potvrdu                │ [Pregledaj izmjene]          │
└───────────────────────────────────┴─────────────────────────────┘
```

Dvosmjerni ulaz iz Vlade i Vojske vodi na istu stranicu resora. Pregled počinje od zadnje izvršene i prve otvorene odluke. Mandat ima listu smjernica i kontrolisani nacrt. Izvještaj je odvojen od uređivanja, sa jasnom razlikom između već izvršenog, planiranog i podataka kojih nema. Desni prostor služi za detalj ili obrazac bez ugniježđene fioke. Brzi izbor kandidata i kratka potvrda mogu i dalje biti izdvojeni dijalozi. Ovlašćenja premijera, resora, GM-a, v.d. i slučaj penzionisanja zadržavaju se. Rad u Odbrani je odvojen od operativnih komandi vojske.

### Ostale kompozicije

- **Središte** koristi jedan red rada sa rokovima i odredištima, stanje prošlog poteza i smislen prikaz karte. Puna hronika ostaje dokument za čitanje. Jedan blok je glavni na praznom i na popunjenom prvom ekranu.
- **Mapa** zadržava platno, koristeći malu traku za slojeve i kontekstualni inspektor. Zatvaranje vraća fokus na otvarač. Lijevi meni ne ulazi u prostor legende i karte pri uvećanju.
- **Vojske, ratovi i bitke** koriste radni registar i detalj s pripadnošću, statusom i sljedećim korakom. Duga stabla dobijaju vlastitu širinu i orijentire, a završene bitke i dokumenti arhivu.
- **Nabavka** prvo pokazuje budžet kupca, dostupnost, cijenu, rok i radnju. Ilustracija je manja u uporednom prikazu i veća u detalju proizvoda. Pregovori, tender i ugovor dijele isti način čitanja uslova.
- **Svijet** koristi zajednički obrazac za registre. UN prvo pokazuje odluku koja je dostupna igraču. Statistika počinje izborom pitanja, države i perioda. Hronika zadržava novinsku stranicu i dobija jasan odnos između spiska izdanja i čitača.
- **Početak i pauza** dobijaju stvarne odvojene tokove za prvi ulaz, nastavak i problem veze. Nova igra prvo pokazuje dvije dostupne mogućnosti i jedan scenario po radnom izboru. Sačuvani GM ostaje u biblioteci i prolazi zasebnu provjeru.

## Arhitektura frontenda i postupno izdavanje

Nova organizacija koristi zajedničke podatkovne i pristupne slojeve, a svaki novi ekran ima vlastiti model prikaza i kompoziciju prema zadatku. Izračuni ostaju na postojećim mjestima. Objavljivanje novog ekrana ne mijenja oblik podataka i ne zahtijeva migraciju postojećih partija.

1. Upisati rute i semantiku odredišta na jedno mjesto. Testirati jednakost starih i novih putanja na stvarnim ulazima, uključujući mapu, depeše i hroniku. Privremena nova ruta može pokazati prototip u internoj provjeri. Stari linkovi zadržavaju smisao kada novi prikaz postane podrazumijevan.
2. Novi tokeni i komponente imaju lokalni korijen i u portalima. Stari globalni CSS se ne prepisuje radi pojedinačne isporuke. Mjerenje i uklanjanje starih dijelova dolazi poslije migracije njihove posljednje rute.
3. Isključivo novi radni prostor upravlja svojim nacrtom, URL kontekstom i ponašanjem fokusa. Pomoćni status je dio odredišta. Dogovoriti kako se prikazuju učitavanje, prazan rezultat, neuspjeh, samo čitanje i zastarjeli podatak.
4. Provjera uz iste podatke poredi put do glavne radnje, broj nepovezanih površina prije radnje i povratak. Uporediti oba prikaza u browseru, pa potvrditi stvarni tok i prava s postojećim API-jem. Smanjivanje broja klikova se cijeni samo kad ostanu jasne posljedice i potvrde.

| Etapa | Predloženi sadržaj samostalnog izdanja | Kada je spremna |
| --- | --- | --- |
| Priprema | Prototip, vizuelne odluke i izolovane komponente | Vlasnik bira pravac i usklađuje REQ-002. Priprema može biti spojena bez izdanja kojim se mijenja igra. |
| Odnosi | Prvi vidljiv rez radnog prikaza; odvajanje završenog raspuštanja se po potrebi izdaje ranije | Igrač može doći do zemlje, ponude, odluke i završenog sporazuma bez čitanja nepovezanih izvještaja. |
| Meni i Središte | Pet stalnih ulaza, imenici po namjeri, komanda poteza | Dostupne stare radnje, valjani kontekst države, prečice i ulaz bez države. Središte može dobiti svoj sljedeći rez. |
| Moja država i Teritorija | Zajednički okvir, pregled države, gradovi i fabrike | Izabrana država i prava su jasni. Otvaranje i povratak rade s postojećim detaljnim prikazima. |
| Ekonomija | Obračun, raspodjela i povratak u knjigu | Sadašnje stanje i posljedica promjene vidljivi u prvom prikazu na 1366 × 768. Ako se radnja prelijeva između modula, izdati povezane komade zajedno. |
| Odbrana | Puna stranica resora i mandat | Uređivanje, dozvola, pregled posljedice i istorija čine jedan tok. Ostali resori mogu kasnije. |
| Vojni i mapni ekrani | Mapa, operativni pregledi, market | Svaki modul može izaći zasebno uz provjeru povezane navigacije i validnih starih URL-ova. |
| Svijet i ulaz | Registri i dokumenti, pa ulazni ekrani | Modul po modul. Hronika ima sačuvan novinski identitet i trajne linkove. |

Izdanje jedne cjeline je dozvoljeno čim je ta cjelina provjerena, uključujući preklapanje sa starim ekranima. Verzija, tag i upute za povratak odnose se na tu cjelinu. Cjeline mogu napredovati paralelno nakon zajedničkih osnova ako se ne mijenja ista navigacija, a jedna osoba ostaje odgovorna za prijelaz između njih. Naslijeđena i nova površina mogu vizuelno da se razlikuju dokle god su ulaz, povratak i primarne kontrole prepoznatljivi. Ova odluka zamjenjuje pravilo jednog zajedničkog izdanja iz starog plana #466 samo za novi ciklus #623.

### Dokaz potreban za izdanje

- Isti scenario i podaci za prije/poslije. Prikazati normalno, prazno, veliko i grešku, duga imena i najmanje jedan neriješen i jedan završeni predmet.
- Desktop 1366 × 768 i 1920 × 1080 ili ista efektivna radna površina. Provjera 125% i 150% uvećanja kao minimum, 200% za zadržavanje primarne kontrole i fokusa. Bez vodoravnog skrola cijele stranice. Tabele i karta mogu imati lokalno pomjeranje.
- Svaka prva radna površina ima čitljiv naslov, jasnu selekciju i vidljivu glavnu radnju ili razlog što je nedostupna. Dostupnost boje, teksta, tastature i fokusa se provjerava na stvarnoj podlozi, u obje teme.
- Tri temeljne probe su otvori ponudu i vrati se na istu državu, prepoznaj i objasni manjak, te sačuvaj mandat i pronađi izvještaj o njemu. Mjeriti pogrešna otvaranja, vrijeme do prve ispravne radnje i otkud se igrač vratio. Uporediti s 2.0 na istim podacima. Brojevi za cilj postavljaju se nakon početne probe.
- Provjeriti Samostalnu, običnu Mrežnu i ranije sačuvanu GM partiju. LAN i prekid veze za cjeline koje dotiču ulaz ili status. Zadržati postojeće zahtjeve i arhitekturnu dokumentaciju pri implementaciji, s povezanim GitHub tiketom.

## Oslonci

[Prvobitni plan](./armiskop-politicki-atlas-sp-mp.md), [tematski atlasi Library of Congress](https://guides.loc.gov/maps-illustrated-guide/thematic-atlases), [postepeno otkrivanje funkcija](https://www.nngroup.com/articles/progressive-disclosure/), [W3C obrazac za kartice](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) i [W3C tastaturno upravljanje](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/).

Korišćeni su `frontend-design` za prepoznatljiv vizuelni jezik, `impeccable` za kompoziciju radne površine i svrhu animacije, `ui-ux-pro-max` za listu–detalj i pretragu, te `web-design-guidelines` za standardne kontrole, fokus i stanja forme.

Za drugi krug preuzeti su [`game-ui-ux`](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/47ad654288b1dfa9056d8109af64e0e337e9e4d9/skills/disciplines/game-ui-ux) za HUD, rezoluciju, slojeve i povratak fokusa te [`game-ui-design`](https://github.com/jeremylongworth-source/AgentSkills/tree/c1b1f01a544c46f161360d1506bc99ee7bf114c5/skills/game-ui-design) za odluke igrača, različitu gustinu mape i upravljačkih ekrana te potpuna stanja. [`game-ui` od amramosa](https://github.com/amramos/game-ai-sdlc/blob/main/plugins/game-sdlc/skills/game-ui/SKILL.md) je dopunsko čitanje o kompoziciji koja kreće od trenutne radnje i o jednakom vizuelnom naglasku previše elemenata. Osnova za dizajn strateških ekrana su gornji primjeri iz igara i [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/basic/).

## GitHub radni red

| Cjelina | Tiketi po redoslijedu |
| --- | --- |
| Priprema | [624](https://github.com/bagi002/ARMISKOP/issues/624) · [625](https://github.com/bagi002/ARMISKOP/issues/625) · [641](https://github.com/bagi002/ARMISKOP/issues/641) |
| Odnosi | [627](https://github.com/bagi002/ARMISKOP/issues/627) · [626](https://github.com/bagi002/ARMISKOP/issues/626) · [628](https://github.com/bagi002/ARMISKOP/issues/628) |
| Meni i Središte | [629](https://github.com/bagi002/ARMISKOP/issues/629) · [630](https://github.com/bagi002/ARMISKOP/issues/630) |
| Moja država i Teritorija | [653](https://github.com/bagi002/ARMISKOP/issues/653) |
| Ekonomija | [631](https://github.com/bagi002/ARMISKOP/issues/631) · [632](https://github.com/bagi002/ARMISKOP/issues/632) |
| Odbrana i Vlada | [633](https://github.com/bagi002/ARMISKOP/issues/633) · [634](https://github.com/bagi002/ARMISKOP/issues/634) · [635](https://github.com/bagi002/ARMISKOP/issues/635) |
| Vojni moduli i mapa | [636](https://github.com/bagi002/ARMISKOP/issues/636) · [637](https://github.com/bagi002/ARMISKOP/issues/637) · [642](https://github.com/bagi002/ARMISKOP/issues/642) · [638](https://github.com/bagi002/ARMISKOP/issues/638) |
| Svijet i ulaz | [639](https://github.com/bagi002/ARMISKOP/issues/639) · [643](https://github.com/bagi002/ARMISKOP/issues/643) · [644](https://github.com/bagi002/ARMISKOP/issues/644) · [645](https://github.com/bagi002/ARMISKOP/issues/645) · [640](https://github.com/bagi002/ARMISKOP/issues/640) · [646](https://github.com/bagi002/ARMISKOP/issues/646) |
