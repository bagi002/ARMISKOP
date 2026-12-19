# ARMISKOP · Detaljna analiza desktop interfejsa

19. decembar 2026. · Pregled frontenda na reviziji `e54abff4`

Ovaj dokument važi za lijevu navigaciju, raspored, ponašanje panela i pristupačnost. Za prihvaćeni vizuelni identitet Atlas/Štab, ulazne ekrane i redoslijed migracije važi [Politički atlas #454](https://github.com/bagi002/ARMISKOP/pull/454). Za razradu pojedinačnih sekcija i razliku između riznice i budžeta poslije obračuna koristiti [raniju analizu „Moja država“](../Docs/analysis/ui_ux_refactor_analysis.md#4-moja-država--ciljni-dizajn).

## Preporuka

Zadržati **Središte kao ulaz u partiju**, a mapu urediti kao poseban radni ekran na kojem se može pregledati entitet bez napuštanja mape. Središte treba da odgovori na tri pitanja: šta traži moju odluku, šta se promijenilo u zadnjem potezu i gdje mogu nastaviti. Na mapi su odgovori drugačiji: šta je izabrano, kako se to odnosi na ostatak mape i gdje je puni detalj. Kombinovanje oba zadatka na jednoj početnoj stranici bi tražilo ili premalu mapu ili potiskivanje odluka.

Prvi prototip obuhvata **Središte, okvir partije, mapu i detalj države ili grada**. Raspored se prvo provjerava u SP i običnom MP nakon zajedničke migracije tokena i fontova. Sačuvane GM i GM multiplayer partije ostaju dostupne, dok se dorada njihovog rasporeda odgađa. Plan se oslanja na postojeće podatke i ovlašćenja. Izmjene pravila simulacije, backend servisa, baze i API ugovora su izvan obima.

Nalazi su iz izvornog koda, lokalnih pretraga vještina i računanja kontrasta CSS tokena. Igra i build nisu pokretani. Raspored iz skica, ponašanje u pregledaču i stvarni koraci igrača ostaju za provjeru na pokrenutoj igri.

## Ključni nalazi i potrebne izmjene

| Prioritet | Nalaz u trenutnom kodu | Promjena i provjera |
| --- | --- | --- |
| Prvi ciklus | HUD prikazuje naziv partije, mod, potez i datum. Središte dio toga ponavlja u velikom zaglavlju, a kontrola poteza prelazi iz zaglavlja Središta u HUD kad se promijeni ekran. [HUD](../frontend/src/components/shell/GameHud.jsx#L50) · [Središte](../frontend/src/components/headquarters/HeadquartersHero.jsx#L8) | Postaviti jednu kontrolu poteza na isto mjesto u vrhu svih ekrana partije. Zadržati različita ponašanja SP i MP, uz postojeće ponašanje sačuvanih GM partija. U HUD-u je stalno vidljiva riznica pod oznakom „Budžet“, a na Središtu su depeše, otvorene odluke, aktivni ratovi i ponude mira dostupni iz postojećih podataka. Provjeriti cilj tutorijala za kontrolu poteza, grešku i ponovni pokušaj. |
| Prvi ciklus | GM prvo vidi pokazatelje i vodič moda, pa depeše i top-liste. Kod igrača su otvorene stavke unutar „Moja država“. Komponenta otvorenih stavki koristi prazan rezultat i prije nego što stigne sažetak, dok panel može istovremeno pokazati grešku učitavanja. [Redoslijed](../frontend/src/pages/SimulationHomePage.jsx#L65) · [Panel države](../frontend/src/components/headquarters/MyStatePanel.jsx#L16) · [Učitavanje sažetka](../frontend/src/hooks/useHeadquarters.js#L11) · [Otvorene stavke](../frontend/src/components/headquarters/OpenItemsList.jsx#L26) | Istaknuti „Za ovaj potez“ i razlikovati učitavanje, stvarno prazan rezultat i nedostupne podatke. Provjeriti da korisnik nikad ne dobije poruku „Ništa ne čeka“ dok se stvarno stanje još ne zna. |
| Prvi ciklus | Ugrađena bočna fioka ima `aria-modal="true"` i kruženje fokusa kao klasični modal, dok CSS namjerno ostavlja ostatak stranice klikabilnim. Escape se u bočnoj fioci osluškuje samo unutar panela. Poslije klika na stranicu fokus izlazi iz panela, a globalne prečice i pauza ostaju blokirane jer ljuska nalazi oznaku dijaloga. Odvojena fioka depeša ima ulogu dijaloga i Esc, ali se pri otvaranju ne vidi premještanje fokusa na njene kontrole. [GameModal](../frontend/src/components/ui/GameModal.jsx#L8) · [Fokus](../frontend/src/hooks/useModalFocus.js#L12) · [CSS fioke](../frontend/src/styles/ui-kit-overlay.css#L30) · [Prečice](../frontend/src/hooks/useShellKeyboard.js#L24) · [Depeše](../frontend/src/components/shell/DispatchTray.jsx#L28) | Razlikovati nemodalni kontekstualni panel od modalne odluke. Panel dobija stabilan naslov, ulaz i povratak fokusa uz dostupnu glavnu stranicu. Modal zadržava fokus, odvaja pozadinu i vraća fokus na okidač ili sljedeći smisleni element. Provjeriti Esc i poslije klika izvan nemodalne fioke, kao i redoslijed zatvaranja za mapu, depeše, potvrdu i pauzu. |
| Prvi ciklus | Interaktivni canvas mape se izlaže kao slika i odabir koristi pokazivač. Stranica već prima `?unit=` za fokus jedinice, dok izbor države ili grada živi samo u komponenti. Otvaranje punog detalja nema analogni povratni kontekst s mape. Direktorij gradova već pokazuje kako to uraditi preko URL-a i povratne adrese. [Canvas](../frontend/src/components/map/CanvasMapFrame.jsx#L59) · [Izbor na mapi](../frontend/src/components/map/SimulationMapView.jsx#L47) · [Ruta mape](../frontend/src/pages/SimulationMapPage.jsx#L52) · [Povratak iz grada](../frontend/src/components/state/StateCitiesDirectory.jsx#L14) | Ponuditi dostupnu listu ili pretragu vidljivih gradova i država koja otvara isti sažetak kao canvas. Pri izlasku u detalj zapamtiti odabrani entitet i položaj mape u tekućoj partiji. URL je pogodan za stabilan izbor, a prolazni položaj kamere može ostati lokalno. Ponovno otvaranje mora poštovati postojeću vidljivost i pristup. |
| Prvi ciklus | `GameTabs` već ima strelice, Home/End i `aria-selected`, ali tab nema `id` i `aria-controls` koji ga vežu za pripadajući sadržaj. U UN-u je sadržaj označen kao `tabpanel`, ali veza s tabom izostaje. [GameTabs](../frontend/src/components/ui/GameTabs.jsx#L18) · [UN](../frontend/src/components/SimulationUnView.jsx#L36) | Povezati prave tabove s njihovim panelima kroz zajednički obrazac i primijeniti ga na grad i UN u prvom prolazu. Tamo gdje postojeće kartice zapravo sužavaju jedan spisak, koristiti filtere sa stanjima umjesto obrasca tabova. Provjeriti čitanje aktivnog taba i kako fokus ulazi u njegov sadržaj. |
| Prvi ciklus | Oznake grupa, iznosa i prečica na stranici države koriste `--ui-muted` i font od 10 px. Izračun za `--ui-muted` na transparentnom panelu složenom preko osnovne pozadine daje približno **3,52:1 u Standardnoj i 3,14:1 u Roza temi**, ispod cilja 4,5:1 za sitan informativan tekst. To su rezultati za navedene CSS kombinacije. [Oznake](../frontend/src/styles/state-shell.css#L63) · [Standardna](../frontend/src/styles/ui-tokens.css#L3) · [Roza](../frontend/src/styles/ui-theme-pink.css#L3) | Uvesti dovoljno svijetao token za sekundarni informativni tekst u obje teme i poseban token fokusa. Provjeriti kompozitne pozadine, linkove i fokus u stvarnom prikazu, naročito iznad mape. |
| Drugi ciklus | Stranica države ima globalnu i lokalnu bočnu navigaciju. Samo njihove širine mogu zauzeti 452 px na 1366 px, prije razmaka. Grad koristi gornje kartice, a vojska ima sopstveni raspored pregleda. [Globalne širine](../frontend/src/styles/game-shell.css#L3) · [Lokalna traka](../frontend/src/styles/state-shell.css#L49) · [Grad](../frontend/src/pages/SimulationCityPage.jsx#L90) · [Vojska](../frontend/src/components/SimulationArmyDetailsView.jsx#L27) | Zajednički red za putanju, naziv i vlasništvo, zatim sažetak i navigacija detalja. U prvom prototipu brojne sekcije države ostaju u grupisanom lokalnom meniju. Na užem radnom prostoru prelaze u kompaktan meni pod naslovom, nakon provjere čitljivosti tabela i označavanja aktivne sekcije. |
| Drugi ciklus | Sortiranje spiska država se čuva lokalno. Klikabilan red u opštem UI kitu je fokusabilan i prima Enter i razmak, ali ako mu je jedina radnja odlazak na detalj, red sam po sebi nema uobičajene mogućnosti linka. [Stanje sortiranja](../frontend/src/pages/SimulationStatesPage.jsx#L9) · [Red tabele](../frontend/src/components/ui/DataTableRow.jsx#L32) | Naziv entiteta postaje pravi link kad otvara stranicu. Operacije u tabeli dobijaju jasno dugme. Koristiti obrazac direktorija gradova za filtere, sortiranje i povratni kontekst gdje je to potrebno. Provjeriti otvaranje detalja u drugoj kartici i povratak na tačan red. |
| Drugi ciklus | Globalne numeričke i slovne prečice imaju zaštitu za polja, modifikatore i otvorene dijaloge. Međutim, trenutno se osluškuju na nivou prozora i u pregledanom kodu nema kontrole za isključivanje ili izmjenu jednokarakternih prečica. [Prečice](../frontend/src/hooks/useShellKeyboard.js#L24) | Zadržati postojeće prečice uz korisničku mogućnost isključivanja ili promjene, uz vidljiv vodič i tastaturno dohvatljive ekvivalente. Dodati preskok na glavni sadržaj kada navigacija postane duža. Provjeriti prečice u pretrazi, panelu i tutorijalu. |

Kriterijumi za pristupačnost i heuristički pregled. [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [W3C obrazac za tabove](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) · [W3C obrazac za modale](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) · [W3C kriterijum za jednokarakternu prečicu](https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html) · [NN/G heuristike](https://www.nngroup.com/articles/ten-usability-heuristics/)

## Predloženi raspored po zadacima

~~~text
HUD: Partija / država     Datum i potez    Budžet    Depeše    Pauza    Kontrola poteza

Lijeva navigacija         Središte                            [Otvori mapu]
> Središte                Za ovaj potez                       Stanje države
  Mapa                    Odluke i diplomatske ponude          Pregled mape
  Moja država             Predlozi za pristanak
  Moji gradovi            Ponude mira i aktivni ratovi         Od prošlog poteza
  Moje vojske
  Ratovi i bitke

HUD: Partija / država     Datum i potez    Budžet    Depeše    Pauza    Kontrola poteza

Lijeva navigacija         Mapa                                Odabrani grad
> Mapa                    Alati, slojevi i pretraga             Sažetak i status
  Ostale stavke           Pozicija i odabrani entitet          [Otvori grad] [Zatvori]
                          Legenda
~~~

Prikaz je konceptualan. Stavke unutar grupa ostaju dostupne prema postojećem profilu.

- **Okvir i pozicija.** Središte i Mapa su prepoznatljiva ulazna odredišta. Unutar širokih ekrana držati jednu stabilnu navigaciju po modulima. Putanju u detalju koristiti za povratak na kolekciju, a kontekstualnu vezu koristiti za povratak na konkretan spisak, selekciju ili mapu. U profilu igrača prečice „Moja država“, „Moji gradovi“ i „Moje vojske“ ostaju vidljive na mjestima gdje daju smisao nadležnosti. Postojeći GM profil zadržava svoju navigaciju u fazi održavanja. [Postojeća konfiguracija profila](../frontend/src/utils/simulationNavigation.js#L46)
- **Središte igrača.** Glavna kolona „Za ovaj potez“ grupiše odluke, diplomatske ponude, predloge za pristanak, aktivne ratove i ponude mira. Budžet je stalno vidljiv u HUD-u. Budžet poslije obračuna dobija zasebnu oznaku u sažetku države kad je dostupan. Uz red treba da se vide vrsta, predmet ili država i postojeći rok kada je dostupan. Druga kolona sažima stanje države i daje ulaze u njene detalje. Vijesti iz hronike prikazati kao pregled prethodnog poteza. Postojeće automatsko otvaranje pošte treba provjeriti zajedno s tutorijalom i hronikom prije bilo kakve promjene tog ponašanja. [Red pošte](../frontend/src/components/headquarters/InboundMailQueue.jsx#L12)
- **Postojeće GM partije.** U ovom ciklusu sačuvati njihovo otvaranje iz redovnog spiska i rad postojećeg okvira, uključujući uloge, potez i čekaonicu gdje postoji. Po završetku SP i MP slijedi eventualna razrada posebnog GM rasporeda.
- **Mapa.** Izbor grada, države ili drugi postojeći tip izbora puni jedan desni prostor. Panel se priključuje mapi kad ima prostora, a na užem desktopu otvara se kao fioka sa predvidivim fokusom i bez prekrivanja alatne trake. Korisnik zadržava isti izbor pri otvaranju punog detalja i povratku, sve dok je taj entitet i dalje vidljiv. Postojeći prioriteti posebnih režima mape i prikazi bez mape ulaze u matricu provjere. [Postojeći prioriteti panela](../frontend/src/components/map/SimulationMapView.jsx#L94) · [Partija bez mape](../frontend/src/pages/SimulationMapPage.jsx#L31)
- **Države, gradovi i vojske.** Primijeniti zajednički red za pretragu, filtere, rezultat i radnje liste. U detalju koristiti istu poziciju za naziv, vlasništvo, glavnu radnju i navigaciju sekcija. Stranica države može zadržati više nivoa, a gradski detalj jednostavniju strukturu. Prikazi tuđe države i entiteta nad kojima igrač ima ovlašćenja moraju ostati usklađeni s postojećim granama. [Detalj države](../frontend/src/pages/SimulationStatePage.jsx#L86)
- **Market, UN, odnosi i statistika.** Nakon probnog toka prenijeti obrazac liste i pregleda na market. U UN-u odvojiti pregled, radni obrazac i arhivu. U statistici koristiti prikladne grafikone uz jasnu jedinicu i tabelu kada je važno poređenje vrijednosti. Glavni meni, učitavanje i čarobnjak nove partije imaju poseban ritam i dolaze nakon okvira partije. Kod čarobnjaka provjeriti nazad, pregled izabranih podataka i očuvanje unosa. [Market](../frontend/src/components/SimulationMarketView.jsx) · [UN](../frontend/src/components/SimulationUnView.jsx) · [Nova partija](../frontend/src/pages/CreateSimulationPage.jsx)

## Vizuelni identitet i jezik

Prihvaćene varijante „Atlas“ i „Štab“ koriste iste semantičke tokene, navigaciju i komponente. Paleta i lokalno isporučeni fontovi definisani su u prijedlogu Političkog atlasa. Dijakritici č, ć, š, ž i đ uvode se ekran po ekran tokom redizajna. Vrijednosti koje se porede u kodu ili čuvaju uz partiju treba provjeriti zasebno. [Politički atlas #454](https://github.com/bagi002/ARMISKOP/pull/454)

## Tiketi za prvi ciklus

- [#458](https://github.com/bagi002/ARMISKOP/issues/458) Razdvojiti učitavanje, prazno stanje i grešku na Središtu.
- [#460](https://github.com/bagi002/ARMISKOP/issues/460) Ispraviti fokus i Escape u bočnoj fioci i depešama.
- [#457](https://github.com/bagi002/ARMISKOP/issues/457) Omogućiti izbor grada ili države na mapi tastaturom.
- [#456](https://github.com/bagi002/ARMISKOP/issues/456) Očuvati izbor pri povratku na mapu.
- [#461](https://github.com/bagi002/ARMISKOP/issues/461) Povezati tabove s pripadajućim panelima.
- [#459](https://github.com/bagi002/ARMISKOP/issues/459) Povećati kontrast sekundarnih oznaka u obje teme.

Stalna pozicija kontrole poteza i reorganizacija navigacije pripadaju redizajnu okvira.

## Kako provjeriti prototip

| Zadatak | Predloženi kriterijum |
| --- | --- |
| Ulazak u postojeću partiju | U SP i običnom MP korisnik vidi naziv, ulogu, datum, budžet i stanje poteza. Prvi pregled razlikuje otvorene stavke, stanje bez stavki i nedostupne podatke. Odvojena provjera kompatibilnosti potvrđuje da se sačuvane GM partije otvaraju kao do sada. |
| Otvori grad sa mape i vrati se | Nakon povratka ostaju vidljivi ista selekcija, isti relevantni sloj i približno isti položaj mape. Uz listu ili pretragu zadatak je moguć i tastaturom. |
| Nađi državu pa se vrati na spisak | Pretraga, sortiranje i vidljivi red ostaju dostupni nakon povratka. Direktni linkovi i tabovi koje igra već podržava rade i poslije osvježavanja. |
| Otvori odluku, zatvori je i nastavi partiju | Esc redom zatvara samo najviši relevantni sloj. Fokus je vidljiv i vraća se na poznato mjesto. Enter u rizičnoj potvrdi ne pokreće nenamjernu radnju. |
| Pređi na naredni potez ili označi spremnost | Jedna primarna kontrola ima ustaljeno mjesto. Pokreće se tačno jedna postojeća radnja, obrada je vidljiva, greška ostaje čitljiva i rezultati se osvježavaju. Provjeriti i prelaz na hroniku. |
| Pregledaj velike brojeve i duga imena | Na 1366 × 768 i 1920 × 1080 u obje teme i pri 125% uvećanju, kontrola poteza, odabrana navigacija i panel ostaju dohvatljivi. Posebno provjeriti 200% uvećanje za fokus i prelivanje, uz izuzetke za sadržaj koji prirodno traži dvije dimenzije poput mape. |

Prije poređenja zabilježiti broj interakcija, gubitke konteksta i tačke gdje učesnik traži kontrolu. Za prototip se poredi isti zadatak na postojećem i predloženom rasporedu. Izbjegavati zbirnu ocjenu bez snimka prikaza i opažanja iz upotrebe.

Redoslijed počinje označavanjem GM režima kao „Uskoro“, ispravkama iz prvog ciklusa i migracijom zajedničkih tokena. Slijede okvir i Središte, Moja država, vojske i ratovi, pa ulazni ekrani i ostali moduli uključujući Market, UN, odnose i statistiku. Pri implementaciji treba uskladiti REQ-002 (stil), REQ-006 i REQ-036 (pregled i uloge) i REQ-040 (mapa), zajedno sa REQ-SW-571/572, 577, 584/586, 592, 598–600, 602, 620/624, 661 i 682. Za promjenu položaja kontrole poteza i ponašanja panela treba prvo uskladiti postojeće softverske zahtjeve, ciljeve tutorijala i arhitekturu. [Zahtjevi](../Docs/requirements/software_requirements.yaml) · [Blok dijagram](../Docs/architecture/block_diagram.puml) · [Dijagram komponenti i klasa](../Docs/architecture/class_diagram.puml) · [Dijagram toka](../Docs/architecture/runtime_diagram.puml)

## Pregled vještina

| Instalirana vještina | Šta je provjereno i primijenjeno |
| --- | --- |
| [Impeccable](https://github.com/pbakaus/impeccable) | Komanda `context` je uspješno pročitala projekat. Pravila za operativni interfejs i heuristički pregled korišćena su za stalnu poziciju poteza, mentalni teret, hijerarhiju i odnos panela prema glavnom zadatku. Projekat nema `PRODUCT.md`, `DESIGN.md` ni aktivne Impeccable hookove. Za ovu analizu poslužio je postojeći projektni kontekst. |
| [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | Pokrenute su lokalne pretrage za gusti desktop dashboard, fokus i modalne obrasce te prikaze zasnovane na mapi. Rezultati su korišćeni kao prijedlozi rasporeda i provjere, bez unošenja generisanog sistema u repozitorij. |
| [Frontend Design](https://skills.sh/anthropics/skills/frontend-design) | Primijenjen na vizuelnu hijerarhiju i kompoziciju. Display tipografija i prepoznatljive površine ostaju dio identiteta, dok se svakodnevna radnja dobija kroz jasnu navigaciju i tipografski mirnije tabele. |
| [Web Design Guidelines](https://skills.sh/vercel-labs/agent-skills/web-design-guidelines) | Lokalna referenca korišćena za semantiku tabova, tipke i linkove, ponudu tastaturne alternative, kontrast i održavanje navigacionog konteksta. |

| Dodatna vještina | Kada se isplati |
| --- | --- |
| [Anthropic Webapp Testing](https://skills.sh/anthropics/skills/webapp-testing) | Prvi dodatak za fazu provjere prototipa. Playwright tok je pogodan za snimke različitih širina, provjeru modala i povratak na mapu kada je igra pokrenuta. |
| [OpenAI Playwright Interactive](https://github.com/openai/skills/blob/main/skills/.curated/playwright-interactive/SKILL.md) | Alternativa prethodnoj vještini za ponovljivu vizuelnu provjeru u istoj sesiji pregledača. Zavisi od dostupnosti `js_repl` u Codexu. |
| [Vercel React Composition Patterns](https://skills.sh/vercel-labs/agent-skills/vercel-composition-patterns) | Koristan pri implementaciji zajedničkih panela, dijaloga i navigacije u detaljima. Izbor obrazaca treba prilagoditi postojećoj verziji Reacta i UI kitu. |
| [Data Dashboard](https://www.skills.sh/plugin87/ux-ui-agent-skills/data-dashboard) i [Accessibility Audit](https://www.skills.sh/plugin87/ux-ui-agent-skills/a11y-audit) | U trenutku pregleda katalog je pokazivao oko 300 i 800 instalacija, u paketu s oko 3.300 GitHub zvjezdica. Pokrivaju grafikone, gustinu i pristupačnost, a provjere iz njihovog paketa traže širu instalaciju. Njihova statička uloga se djelimično preklapa sa već korišćenim vještinama. |

Za ovu analizu korišćene su četiri postojeće vještine. Najvažnija dodatna sposobnost za sljedeću fazu je provjera u pregledaču, jer jedino pokrenuti prikaz može potvrditi stvarni redoslijed fokusa, odsijecanje sadržaja, položaj panela i očuvanje konteksta. Automatizovani pregled pristupačnosti može dopuniti ručnu probu tastaturom. [axe-core](https://github.com/dequelabs/axe-core)
