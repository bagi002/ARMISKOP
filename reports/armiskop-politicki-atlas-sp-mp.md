# Politički atlas · Novi identitet ARMISKOP-a za SP i MP

## Odluka o smjeru

**Samostalna i obična mrežna igra treba da budu ista igra iz perspektive države koju vodiš.** Od prvog menija do Središta, igrač vidi gdje se nalazi, kojom državom upravlja, koje ga odluke čekaju i šta će se desiti kad završi potez. Glavni motiv je politički atlas iz sredine 20. vijeka, preveden u savremen desktop interfejs. Na vrhu je prepoznatljiva navigacija, u sadržaju dominira ime države, a karte služe orijentaciji i odabiru scenarija.

Ovaj prijedlog pokriva početni i najviši nivo interfejsa. Obuhvata glavni meni, novu i sačuvanu partiju, katalog scenarija, MP ulazak, okvir partije i Središte. Mapa, država, svijet i ostali moduli pregledani su kao odredišta tih ekrana. Njihovi unutrašnji alati, tabele, ekonomski i vojni prikazi, uređivanje mapa i pravila simulacije pripadaju narednim fazama. Nove glavne površine služe kao osnov za tu kasniju migraciju.

**U fazi implementacije povući GM i GM multiplayer iz redovnog izbora nove igre.** Ovo je predložena izmjena frontenda. Sačuvane GM partije treba otvoriti kroz zaseban dio arhive u „Učitaj partiju“, uz postojeće ponašanje. Podrazumijevani „Nastavi“ odnosi se na posljednju dostupnu SP ili MP partiju. Podaci o modovima, postojeća ovlašćenja i mogućnost otvaranja starih partija ostaju potrebni.

Analiza je urađena na izvoru frontenda s grane `dev` (`e54abff4`). Aplikacija nije pokretana. Priloženi vizuelni koncept služi provjeri stila i rasporeda i koristi ilustrativan potez i podatke, dok specifikacija ispod određuje stvarno ponašanje.

![Skica Središta sa državom, odlukama i atlasom](armiskop-politicki-atlas-skica.png)

## Šta današnji UI prenosi iz GM-a

| Sloj | Zatečeno u kodu | Posljedica za SP i MP |
| --- | --- | --- |
| Glavni meni | Animirana taktička pozadina, generičan „Nastavi“ i četiri ravnopravna moda pod „Nova igra“. [Glavni meni](../frontend/src/pages/HomePage.jsx) · [Izbor moda](../frontend/src/components/home/NewGameScreen.jsx#L24) | Igrač prvo mora razumjeti razliku između dva tipa GM-a i dva tipa igre. Sačuvana partija može ga vratiti u režim čiji interfejs izgleda isto na ulazu. |
| Nova igra | Drugi izbor četiri moda postoji u čarobnjaku. `?mode=` preskače taj izbor, nepoznata vrijednost završava u GM-u, a inicijalna vrijednost u čarobnjaku takođe je GM. Katalog scenarija otvara isti čarobnjak preko `?map=`. [Ulaz](../frontend/src/pages/CreateSimulationPage.jsx#L19) · [Tumačenje moda](../frontend/src/utils/gameModeUi.js#L54) · [Početno stanje](../frontend/src/hooks/useNewGameWizard.js#L46) · [Katalog](../frontend/src/utils/mapCatalogUi.js#L54) | Dovoljno je ući drugim putem da se ponovo pojavi GM. Skrivanje kartica samo u glavnom meniju bi ostavilo ostale ulaze nedosljednim. |
| Ulazak u partiju | Okvir partije već je montiran dok se učitava sjedište, bira igračka pozicija ili čeka mrežna ekipa. SP automatski preuzima jedno sjedište, a MP ima izbor sjedista i čekaonicu. [Raspored aplikacije](../frontend/src/layout/AppLayout.jsx#L38) · [Ulaz u partiju](../frontend/src/components/multiplayer/SimulationMultiplayerGate.jsx#L22) | U MP-u igrač vidi dijelove interfejsa partije prije nego što ima pristup igri. Stanje „biram ulogu“ i stanje „igram“ treba fizički odvojiti uz jasnu putanju između njih. |
| Prikaz aktivne partije | SP i MP koriste `play` profil koji filtrira GM grupe i dodaje „Moja država“, „Moji gradovi“ i „Moje vojske“. Središte dijeli postojeći hero, pločice i depeše. Kontrola poteza mijenja poziciju između Središta i HUD-a. [Navigacija](../frontend/src/utils/simulationNavigation.js#L46) · [Središte](../frontend/src/pages/SimulationHomePage.jsx#L65) · [HUD](../frontend/src/components/shell/GameHud.jsx#L48) | I dalje je vidljiva struktura modula i opštih metrika, a identitet države i zadaci igrača stiču prednost tek unutar nekih panela. |
| Razlika u potezu | SP ima „Završi potez“. Današnji MP natpis na isto dugme stavlja spremnost, broj spremnih i povlačenje potvrde. [SP kontrola](../frontend/src/components/shell/EndTurnButton.jsx#L31) · [MP kontrola](../frontend/src/components/multiplayer/MultiplayerReadyButton.jsx#L5) | Potez treba imati isto mjesto u oba moda, ali „spreman sam i čekam“ mora biti jasno različito od „simulacija je počela obraditi potez“. |

## Vizuelni identitet

| Uloga | Prijedlog |
| --- | --- |
| Pozadina i površine | Zagasan zeleno-plavi ton tinte `#182422`, mirna površina `#233330` i dodatna dubina kroz pravila i poravnanje. Glavni meni i katalog dobijaju veliki atlas. Unutar partije atlas je ograničen na pregled mape, uz stabilnu neprozirnu podlogu radnog teksta. |
| Tekst i akcent | Papirni ton `#EDE6D7`, sekundarni `#B5C2B4`, oker `#D9B978` za primarnu radnju i jasnu oznaku izbora. Fokus `#ABD3E4` ima svoju ulogu. Upozorenje, spremnost i greška imaju tekst i ikonu. Političke boje svijeta ostaju vrijednosti iz scenarija. |
| Tipografija | Source Serif 4 za ARMISKOP, naziv scenarija i naslov države. Source Sans 3 za navigaciju, forme, depeše i brojke, uz tabularne cifre gdje se upoređuju vrijednosti. Koristiti latinicu koja pokriva č, ć, ž, š i đ. Predložena osnova je 15–16 px, sa 13–14 px za manju pomoćnu informaciju. [Source Serif](https://github.com/adobe-fonts/source-serif) · [Source Sans](https://github.com/adobe-fonts/source-sans) |
| Kartografski potpis | Jedna karakteristična kompozicija: pogled na konturu scenarija, diskretno sjenčenje reljefa, naglašen izbor i prepoznatljiv okvir atlasa. Na scenarijima i sačuvanim partijama koristi se isti način predstavljanja prostora. Za stvarne podatke koristiti postojeći pregled scenarija ili mape, uz neutralnu ilustraciju ako valjan pregled ne postoji. [Kartografska obrada reljefa](https://ikgrelief.ethz.ch/design/) |
| Ikone i kretanje | Jedna porodica ikona, osnovne radnje imaju tekst. Blagi prelaz pri otvaranju kartice i prelasku iz čekaonice u partiju. Prikaz smanjenog kretanja neposredno pokazuje krajnje stanje. Tekst, status i fokus ostaju čitljivi i preko mapnih površina. |
| Tema i postojeća preferencija | **Politički atlas** je predloženi identitet za SP i MP. U postavkama treba u prototipu provjeriti kako sačuvana Roza tema nasljeđuje paletu preko istih semantičkih uloga. Zadržati njeno korisničko podešavanje i provjeriti oba prikaza na stvarnoj kompozitnoj pozadini. |

Na ravnoj predloženoj površini `#233330` proračun sRGB kontrasta je oko **10,65:1** za glavni tekst i **7,14:1** za sekundarni tekst. To je provjera para boja. Kontrast preko reljefa, fokus i sva interaktivna stanja traže provjeru u pregledaču. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [Xbox smjernice za tekst](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101)

Dva druga pravca vrijedna odmjeravanja bila su novinski prelom i jednobojni administrativni registri. Prvi nosi hroniku odlično, ali bi hronika i trenutne odluke na Središtu djelovale istovjetno. Drugi je praktičan za tabele, ali daje slabiji osjećaj mjesta i scenarija. Atlas daje prepoznatljiv identitet meniju i mapi, a u radnim ekranima ostavlja čiste površine i jasne oznake.

## Raspored i tekst po površinama

| Površina | Prijedlog za prvi prikaz | Šta se provjerava |
| --- | --- | --- |
| **Glavni meni** | Lijevo ARMISKOP, zatim „Nastavi“ ako postoji valjana SP ili MP partija, „Nova igra“ i „Učitaj partiju“. „Scenariji“ i „Podešavanja“ imaju mirniji položaj pri dnu. Desno je jedna karta ili pregled posljednje partije, sa stvarnim imenom, modom i potezom. Editor mapa prelazi u sekundarne alate kataloga. | Prvi ulazak može odmah pokrenuti novu igru. Povratnik vidi koju će partiju nastaviti. Greška pri učitavanju zadnje partije ima jasan put do biblioteke. |
| **Nova igra** | Izbor između „Samostalna igra“ i „Mrežna igra“, sa jednom rečenicom o razlici. Nakon toga zajednički koraci **Scenario → Izbor države → Pregled**. MP na koraku izbora dobija urednik igrača i dodjelu država, a SP izabere jednu državu. Korak s pregledom nudi naziv partije, početnu godinu i potvrdu dodjele iz postojećih podataka. | Povratak čuva unos dok su vrijednosti i dalje važeće, a promjena scenarija objašnjava ako stari izbor države više nije moguć. Nema neoznačenih modova ni tihog prelaska u GM. |
| **Učitaj partiju i scenariji** | U biblioteci spisak je lijevo, a odabrana stavka desno prikazuje kartu ili neutralni pregled, naziv, mod, datum i postojeću ulogu ako je poznata. Akcije „Nastavi“ ili „Uđi u partiju“ vode u postojeći tok. „Arhiva GM partija“ je zaseban filter ili odjeljak. Katalog koristi isti raspored za scenarije sa neaktivnom radnjom i razlogom za nedostupan scenario. | Duga imena i odsustvo sličice ne ruše raspored. Stari zapisi se i dalje otvaraju. Preuzimanje sjedista i brisanje ostaju jasno označene, odvojene radnje. |
| **Odabir igrača i MP čekaonica** | Jedan ulazni prikaz po vizuelnom jeziku čarobnjaka, prije alatne trake partije. Izbor prikazuje ime, države i stanje mjesta. Čekaonica prikazuje ime partije, koga igraš, „Prisutni 2 od 4“ i koja mjesta čekaju. Treba dodati kratko postojeće uputstvo za pristup na istoj mreži. | Razlikuju se prisutnost prije početka, spremnost za potez usred partije, problem veze i zauzeto mjesto. Automatski ulazak ostaje zasnovan na postojećem stanju čekaonice. |
| **Okvir partije** | Zajednička gornja traka **Središte · Mapa · Moja država · Svijet**. „Moja država“ vodi na postojeći detalj i u MP-u otvara izbor ako osoba vodi više država. „Svijet“ je grupisan meni za postojeće odredišne rute, uključujući države i gradove, diplomatiju i UN, vojsku i market, statistiku i hroniku. Desno su potez, datum, depeše i primarna kontrola. Pauza je na stalnom mjestu. | Glavne cjeline su dostupne iz oba moda. Postojeće prečice, direktne rute i tutorijal imaju funkcionalne ekvivalente. Glavna traka se sužava grupisanjem, a kontrole ostaju dohvatljive tastaturom. |
| **Središte** | „Jugoslavija“ ili drugo stvarno ime države nosi naslov. Ispod ide mali red scenarija, datuma i najvažnijih postojećih podataka o državi. Glavna kolona „Za ovaj potez“ prikazuje odluke, ponude i glasanja kad ih postojeći podaci izlažu. „Od prošlog poteza“ daje vijesti i link na hroniku. Desno je sažeta mapa i „Otvori mapu“. | Unutar prvog ekrana vidi se država, glavni zadatak i status poteza. Financijski ili drugi broj pojavljuje se samo kada pomaže odluci. Odredišta za rangiranja ostaju u postojećim pregledima po ovlašćenjima. |
| **Pauza, postavke i prvi koraci** | Pauza drži „Nastavi“, pristup postavkama, podršci i izlazu iz partije. Nove igrače kratko uvesti u Središte, mapu i kontrolu poteza adaptacijom postojećeg tutorijala. Prioritetne događaje i greške ne prikrivati preklapanjem tutorijala, depeše i hronike. | Pristup iz tipke Esc i dugmeta je predvidiv. Fokus se vraća na prethodni element, tutorijal se može preskočiti i ponovo otvoriti, a poruke imaju polaznu tačku za nastavak. |

Puna mapa ostaje poseban ekran. Početni pregled prikazuje samo trenutno dostupne informacije i koristi postojeća ograničenja vidljivosti. Mini-karta i velika karta mogu dijeliti paletu okvira, tipografiju i značenje selekcije uz zadržavanje sadašnjeg prikaza sadržaja mape. Za početni pregled se najprije provjerava šta je moguće s već učitanim podacima ili sa sažetkom scenarija. Dodatno učitavanje cijele radne mape na Središtu zahtijevalo bi mjerenje i poseban razlog.

## Dva toka kroz isti interfejs

~~~text
Glavni meni
  ├─ Nastavi / Učitaj partiju
  └─ Nova igra → Samostalna ili Mrežna → Scenario → Države → Pregled
                                        │
      Samostalna: automatski ulazak ─────┤
      Mrežna: izaberi igrača → čekaonica ┤
                                        v
                Središte ↔ Mapa ↔ Moja država ↔ Svijet
~~~

| Stanje | SP | Obični MP |
| --- | --- | --- |
| Nova partija | Jedna država. Jezik je „Izaberi državu koju ćeš voditi“. | Dodaju se postojeći igrači i njihove države. Jezik je „Dodijeli države igračima“. |
| Ulazak | „Učitavamo tvoju državu“ dok se automatski zauzima mjesto. | „Izaberi igrača“, zatim status čekaonice kada je potrebna. Ako se igrač vraća na već potvrđeno mjesto, postojeći ulaz u partiju treba zadržati. |
| Aktivna igra | Fiksno dugme „Završi potez“, zatim „Obrada poteza…“. | Na istom mjestu „Spreman za potez“. Nakon potvrde vidljivo „Spremni 2 od 4“ kao zaseban status i postojeća akcija „Povuci spremnost“. Nakon početka obrade obje varijante koriste isti prikaz obrade. |
| Više država ili nedostupna država | Jedno postojeće vlasništvo, a ako učitavanje ili preuzimanje zakaže, jasan oporavak kroz postojeće ulaze. | Odabrana država ostaje vidljiva, sa izborom drugih država koje taj igrač vodi. Stanje bez dostupne države i aktivno mjesto na drugom računaru imaju odvojenu poruku. |

## Povlačenje GM opcija i redoslijed rada

1. **Jedan izbor za sve korisničke ulaze.** Predvidjeti jedan frontend izvor dostupnih režima za kreiranje, odvojen od prikaza metapodataka svih sačuvanih partija. Pokriti meni, korak moda, „Igraj na ovoj mapi“, praznu biblioteku i direktne URL-ove. Direktni linkovi sa `gm`, `gm_multiplayer`, starim `single` ili nepoznatim modom vraćaju na izbor dvije mogućnosti s kratkom porukom, uz zadržavanje važećeg parametra scenarija. Slanje forme traži izričit izbor SP ili MP.
2. **Glavni meni i priprema partije.** Primijeniti vizuelni identitet na glavni meni, izbor scenarija, biblioteku i čarobnjak. Isti model podataka i validacija koriste se za postojeće korake. Prvi prototip provjerava ulaz novog igrača, vraćanje na sačuvanu partiju i ponovno otvaranje arhive.
3. **MP čekaonica i novi okvir.** Provjeriti slijed ulaznih stanja prije montiranja vidljive navigacije igre, fokus poslije prelaza, gubitak mjesta i povratak. SP i MP koristiti jedan raspored aktivne partije i postojeće različite komponente ponašanja poteza.
4. **Središte i priključci na postojeće rute.** Postaviti državu, red odluka, vijesti i sažetu kartu. Povezati svaku stavku s postojećim, dozvoljenim odredištem. Tek nakon potvrde tih puteva proširivati novi stil na unutrašnje module.

Za postojeći GM ne predlaže se migracija podataka niti promjena svijeta. Za rad na implementaciji prvo uskladiti REQ-002, REQ-004, REQ-005, REQ-006 i REQ-036, posebno REQ-SW-569 (četiri moda iz menija), 579 (četiri moda i čarobnjak), 572/580 (okvir i SP kontrola), 583/617 (sjedista i čekaonica), 584/602 (Središte i biblioteka), 598/599/632 (navigacija) i 682/683 (tutorijal). REQ-SW-234 uređuje postojeću Roza temu. Ciljevi za implementaciju zahtijevaju usklađene blok, class i runtime dijagrame. [Zahtjevi visokog nivoa](../Docs/requirements/high_level_requirements.yaml) · [Softverski zahtjevi](../Docs/requirements/software_requirements.yaml) · [Blok](../Docs/architecture/block_diagram.puml) · [Class](../Docs/architecture/class_diagram.puml) · [Runtime](../Docs/architecture/runtime_diagram.puml)

### Prve provjere prototipa

| Proba | Uslov za prihvatanje |
| --- | --- |
| Novi igrač, SP | Sa čistim lokalnim stanjem nađe samostalnu igru, odabere scenario i državu, uđe pravo u Središte i otvori mapu bez ekrana za izbor mjesta. |
| Dva igrača, obični MP | Sa istog početnog prikaza pripreme ili učitaju mrežnu partiju. Status „prisutan“ u čekaonici i status „spreman“ u potezu imaju različite oznake. Igrač zna šta mu nedostaje i koji je njegov sljedeći korak. |
| Povratak i stari linkovi | Važeće SP/MP sačuvane partije se nastavljaju. Stare GM partije su jasno označene i dostupne kroz arhivu. Nijedan redovni frontend ulaz ni nepoznat parametar ne kreira GM ili GM multiplayer. |
| Jedan ekran, isti prioriteti | Na 1366 × 768 i 1920 × 1080 oba moda imaju isto mjesto za mapu, svoju državu, depeše i kontrolu poteza. Provjera s tastaturom, 125% povećanjem i smanjenim kretanjem, uključujući duge nazive i oba tematska podešavanja. |
| Neidealna stanja | Provjeriti nula sačuvanih partija, učitavanje, neuspješno preuzimanje mjesta, MP prekid veze, nemoć učitavanja odluka i stvarno prazan red. Poruka mora objasniti stanje i ponuditi radnju kad postoji. |

## Šta je preuzeto iz istraživanja

- **Civilization VII** daje primjer postavljanja identiteta igrača i istorijskog okvira kroz konkretne odabire pri ulasku. U ARMISKOP-u to postaju scenario, država i pregled sa postojećim početnim datumom. [Zvanični pregled modova](https://support.civilization.com/hc/en-us/articles/37236418646675-Civilization-VII-Game-Modes)
- **Age of Empires IV** pokazuje odvojene pripreme za samostalnu i mrežnu igru, uz mapu i postavke kao zajedničke pojmove. ARMISKOP zadržava svoj LAN tok i postojeći način ulaska. [Priprema samostalne partije](https://support.ageofempires.com/hc/en-us/articles/4898763114388-Testing-a-Mod) · [MP čekaonica](https://support.ageofempires.com/hc/en-us/articles/24392126344340-Cross-network-and-input-settings-for-Age-IV)
- **Victoria 3** koristi kartu kao prepoznatljivi vizuelni oslonac koji prati radnje i smanjuje takmičenje između mape i kontrola. ARMISKOP dobija vlastiti prelom početnog ekrana, u kojem odabrana država i odluke igrača dobijaju prednost. [Bilješke o grafičkom smjeru](https://www.paradoxinteractive.com/games/victoria-3/news/dev-diary-49-graphic-overview)
- **NN/G i Xbox** daju kriterijume za postepeno otkrivanje opcija, vidljiv status i razumljiv fokus. Primijenjeni su na dvije javne ulazne mogućnosti, odvajanje čekaonice i poteza i vidljive povratne putanje. [NN/G](https://www.nngroup.com/articles/progressive-disclosure/) · [Xbox UI navigacija](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/112)

**Impeccable** je korišćen za učitavanje konteksta i razradu površina koje se koriste za izbor i rad. **Frontend Design** je korišćen za kompoziciju, čitljiv naslov i kartografski motiv. **UI/UX Pro Max** je lokalno pretražen za raspored desktop igre, napredak kroz korake, povratak i stanja učitavanja. Pretraga je ponudila i 3D stil koji bi povećao cijenu i vizuelni teret ovog interfejsa, pa je uzet princip zajedničkog okvira i vidljivog napretka. **Web Design Guidelines** korišćen je za semantiku fokusa, statusa, navigacije i obrade forme. Ilustrativni prikaz Središta generisan je ugrađenim ImageGen alatom, kao skica originalnog vizuelnog pravca.

<details>
<summary>Uputa za generisanje ilustrativne skice</summary>

Use case: ui-mockup. Generate one polished, original, full-frame desktop game UI concept for ARMISKOP, a fictional 1960 political strategy simulation, 16:9 landscape. The visual direction is a mid-century political atlas redesigned as modern desktop software. The screenshot shows the actual front-on flat interface, edge to edge, no device frame, no external presentation borders, no separate caption.

Use a compact 58px top strip and content with generous spacing. Top strip from left to right: a small serif ARMISKOP wordmark, navigation labels “Središte”, “Mapa”, “Moja država”, “Svijet”, then right-side “Potez 4” and a warm ochre rectangular “Završi potez” button. State identity starts below aligned left: large elegant off-white serif “Jugoslavija”, plain small “Balkan 1960” directly below. Work area is an asymmetric two-column editorial layout: about 60% to the left, a clearly readable “Za ovaj potez” heading and exactly three simple one-line items “Odluke”, “Ponude”, “Glasanja”, each using restrained thin rules, count and no filler description; on the right, a large carefully crafted original illustrated atlas inset of the Adriatic coast and western Balkan peninsula with subdued blue-green ink water and muted gray-green shaded relief, simple dotted cities, one subtle ochre state outline, no combat markers or unit icons, caption “Mapa” under the inset. Below left, a compact “Od prošlog poteza” section with uncomplicated horizontal rules and short date marks. The image is about layout and visual identity, so keep displayed text to the requested labels, no filler, no gibberish and no graphics indicating actual real-world conflict.

Palette: blue-green charcoal ink #182422 backdrop, slate forest #233330 panels, warm bone #EDE6D7 text, muted sage #B5C2B4 supporting text, ochre #D9B978 for only the primary action and small selected-map accents. Natural atlas shading is confined to the map. Use beautiful print-inspired serif for headings and a crisp humanist sans for interface labels, sentence case, no tiny tracked caps. Thin restrained rules, small squared corners. Original design, no resemblance to any specific existing game GUI, no vectors of weapons, neon, camouflage, radar, comic or military user-interface decoration. Keep typography legible and map subtle enough to support text. This is a concept screenshot, no output title or watermark.

</details>
