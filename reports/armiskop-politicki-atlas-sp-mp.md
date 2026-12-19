# Politički atlas · Novi identitet ARMISKOP-a za SP i MP

Za raspored, lijevu navigaciju i ponašanje panela koristiti [detaljnu analizu #449](https://github.com/bagi002/ARMISKOP/pull/449). Ovaj dokument određuje vizuelni identitet, ulazne ekrane i redoslijed migracije. [Odluke vlasnika](https://github.com/bagi002/ARMISKOP/pull/454#issuecomment-7865955568)

## Odluka o smjeru

**Samostalna i obična mrežna igra treba da budu ista igra iz perspektive države koju vodiš.** Od prvog menija do Središta, igrač vidi gdje se nalazi, kojom državom upravlja, koje ga odluke čekaju i šta će se desiti kad završi potez. Glavni motiv je politički atlas iz sredine 20. vijeka, preveden u savremen desktop interfejs. Na vrhu je prepoznatljiva navigacija, u sadržaju dominira ime države, a karte služe orijentaciji i odabiru scenarija.

Ovaj prijedlog pokriva početni i najviši nivo interfejsa. Obuhvata glavni meni, novu i sačuvanu partiju, katalog scenarija, MP ulazak, okvir partije i Središte. Mapa, država, svijet i ostali moduli pregledani su kao odredišta tih ekrana. Njihovi unutrašnji alati, tabele, ekonomski i vojni prikazi, uređivanje mapa i pravila simulacije pripadaju narednim fazama. Nove glavne površine služe kao osnov za tu kasniju migraciju.

**GM i GM multiplayer ostaju u igri.** Njihov razvoj je pauziran, pa se pri kreiranju nove igre prikazuju ispod dvije dostupne kartice, kao manje neaktivne stavke sa oznakom „Uskoro“. Postojeće GM partije ostaju u redovnom spisku, s oznakom moda, i otvaraju se kroz postojeći tok. „Nastavi“ vodi na posljednju dostupnu SP ili običnu MP partiju. Otvaranje GM partije iz spiska ne mijenja pokazivač za „Nastavi“. Ako nema dostupne SP ili obične MP partije, igrač bira iz spiska ili pokreće novu igru.

Analiza je urađena na izvoru frontenda s grane `dev` (`e54abff4`). Skice koriste ilustrativne brojeve i nazive. Aplikacija nije pokretana.

## Šta današnji UI prenosi iz GM-a

| Sloj | Zatečeno u kodu | Posljedica za SP i MP |
| --- | --- | --- |
| Glavni meni | Animirana taktička pozadina, generičan „Nastavi“ i četiri ravnopravna moda pod „Nova igra“. [Glavni meni](../frontend/src/pages/HomePage.jsx) · [Izbor moda](../frontend/src/components/home/NewGameScreen.jsx#L24) | Igrač prvo mora razumjeti razliku između dva tipa GM-a i dva tipa igre. Sačuvana partija može ga vratiti u režim čiji interfejs izgleda isto na ulazu. |
| Nova igra | Drugi izbor četiri moda postoji u čarobnjaku. `?mode=` preskače taj izbor, nepoznata vrijednost završava u GM-u, a inicijalna vrijednost u čarobnjaku takođe je GM. Katalog scenarija otvara isti čarobnjak preko `?map=`. [Ulaz](../frontend/src/pages/CreateSimulationPage.jsx#L19) · [Tumačenje moda](../frontend/src/utils/gameModeUi.js#L54) · [Početno stanje](../frontend/src/hooks/useNewGameWizard.js#L46) · [Katalog](../frontend/src/utils/mapCatalogUi.js#L54) | Dovoljno je ući drugim putem da se ponovo pojavi GM. Skrivanje kartica samo u glavnom meniju bi ostavilo ostale ulaze nedosljednim. |
| Ulazak u partiju | Okvir partije već je montiran dok se učitava sjedište, bira igračka pozicija ili čeka mrežna ekipa. SP automatski preuzima jedno sjedište, a MP ima izbor sjedišta i čekaonicu. [Raspored aplikacije](../frontend/src/layout/AppLayout.jsx#L38) · [Ulaz u partiju](../frontend/src/components/multiplayer/SimulationMultiplayerGate.jsx#L22) | U MP-u igrač vidi dijelove interfejsa partije prije nego što ima pristup igri. Stanje „biram ulogu“ i stanje „igram“ treba fizički odvojiti uz jasnu putanju između njih. |
| Prikaz aktivne partije | SP i MP koriste `play` profil koji filtrira GM grupe i dodaje „Moja država“, „Moji gradovi“ i „Moje vojske“. Središte dijeli postojeći hero, pločice i depeše. Kontrola poteza mijenja poziciju između Središta i HUD-a. [Navigacija](../frontend/src/utils/simulationNavigation.js#L46) · [Središte](../frontend/src/pages/SimulationHomePage.jsx#L65) · [HUD](../frontend/src/components/shell/GameHud.jsx#L48) | I dalje je vidljiva struktura modula i opštih metrika, a identitet države i zadaci igrača stiču prednost tek unutar nekih panela. |
| Razlika u potezu | SP ima „Završi potez“. Današnji MP natpis na isto dugme stavlja spremnost, broj spremnih i povlačenje potvrde. [SP kontrola](../frontend/src/components/shell/EndTurnButton.jsx#L31) · [MP kontrola](../frontend/src/components/multiplayer/MultiplayerReadyButton.jsx#L5) | Potez treba imati isto mjesto u oba moda, ali „spreman sam i čekam“ mora biti jasno različito od „simulacija je počela obraditi potez“. |

## Vizuelni identitet

Vlasnik je prihvatio da novi identitet zamijeni postojeće boje i tipografiju u cijeloj igri. „Politički atlas“ je zajednički sistem s dvije varijante. Vlasnik treba da uskladi sadržaj REQ-002 prije implementacije novog stila. [Odluka vlasnika](https://github.com/bagi002/ARMISKOP/pull/454#issuecomment-7865955568)

| | Atlas | Štab |
| --- | --- | --- |
| Gdje | Meni, nova igra, čekaonica, Središte, Moja država, gradovi, diplomatija, UN i statistika | Vojske, ratovi i bitke, vojni market i vojni slojevi mape |
| Smjer | Politički atlas i državni dokument | Operativna karta i vojna naredba |
| Pozadina i panel | `#182422` i `#233330` | `#171B16` i `#242A21`, početne maslinaste vrijednosti |
| Naslovi | Source Serif 4 | Podebljan i zbijen Source Sans 3 |
| Detalji | Diskretan reljef i konture granica | Kartografska mreža, oznake jedinica i zasječen ugao glavnog panela |

Obje varijante dijele isti skup `--ui-*` tokena, raspored, navigaciju, dugmad, tabele, oznake, tijelo teksta u Source Sans 3 i tabularne cifre. Varijanta se postavlja na korijen stranice kroz vrijednosti tokena. Hronika zadržava novinski format u novom okviru. Tekst je u papirnom tonu `#EDE6D7`, sekundarni tekst `#B5C2B4`, a oker `#D9B978` služi primarnoj radnji. Aktivna navigacija i izbor imaju oznaku oblikom i stanjem, uz vidljiv fokus `#ABD3E4`. Crvena ostaje za rat, gubitke i greške. Status u obje varijante ima tekst ili ikonu uz boju. Političke boje ostaju vrijednosti iz scenarija. [Kartografska obrada reljefa](https://ikgrelief.ethz.ch/design/)

Isporučiti oba fonta lokalno uz igru, u formatima i podskupovima koji pokrivaju latinicu i č, ć, š, ž i đ. Korišćenje menija, forme i partije na LAN-u treba provjeriti bez interneta. Dijakritici se uvode ekran po ekran. Identifikatore, uporedive vrijednosti i tekst koji je već dio sačuvanih partija mijenjati tek uz zasebnu provjeru. [Source Serif](https://github.com/adobe-fonts/source-serif) · [Source Sans](https://github.com/adobe-fonts/source-sans)

Kontrast glavnog i sekundarnog teksta na ravnoj Standardnoj površini iznosi oko 10,65:1 i 7,14:1 u Atlasu te 11,83:1 i 7,94:1 u Štabu. Provjeriti stvarne površine, fokus, tekst preko reljefa i Roza temu u obje varijante. Smanjeno kretanje prikazuje završno stanje bez prelaza. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [Xbox smjernice za tekst](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101)

## Raspored i tekst po površinama

| Površina | Prijedlog za prvi prikaz | Šta se provjerava |
| --- | --- | --- |
| **Glavni meni** | Lijevo ARMISKOP, zatim „Nastavi“ ako postoji dostupna SP ili obična MP partija, „Nova igra“ i „Učitaj partiju“. „Scenariji“ i „Podešavanja“ imaju mirniji položaj pri dnu. Desno je jedna karta ili pregled posljednje partije, sa stvarnim imenom, modom i potezom. Editor mapa prelazi u sekundarne alate kataloga. | Prvi ulazak može odmah pokrenuti novu igru. Povratnik vidi koju će partiju nastaviti. Greška pri učitavanju zadnje partije ima jasan put do biblioteke. |
| **Nova igra** | Glavne aktivne kartice su „Samostalna igra“ i „Mrežna igra“, sa jednom rečenicom o razlici. Ispod su neaktivni „GM“ i „GM multiplayer“ s oznakom „Uskoro“. Predlaže se zadržati postojeću oznaku „Beta“ uz SP i MP, kao nenametljivu informaciju, dok nema odluke o izlasku iz bete. Nakon toga zajednički koraci **Scenario → Izbor države → Pregled**. MP na koraku izbora dobija urednik igrača i dodjelu država, a SP izabere jednu državu. Korak s pregledom nudi naziv partije, početnu godinu i potvrdu dodjele iz postojećih podataka. | Povratak čuva unos dok su vrijednosti i dalje važeće, a promjena scenarija objašnjava ako stari izbor države više nije moguć. Nema neoznačenih modova ni tihog prelaska u GM. |
| **Učitaj partiju i scenariji** | U biblioteci spisak je lijevo, a odabrana stavka desno prikazuje kartu ili neutralni pregled, naziv, mod, datum i postojeću ulogu ako je poznata. Akcije „Nastavi“ ili „Uđi u partiju“ vode u postojeći tok. Sačuvane GM partije ostaju među ostalim partijama s vidljivom oznakom moda. Katalog koristi isti raspored za scenarije sa neaktivnom radnjom i razlogom za nedostupan scenario. | Duga imena i odsustvo sličice ne ruše raspored. Stari zapisi se i dalje otvaraju. Preuzimanje sjedišta i brisanje ostaju jasno označene, odvojene radnje. |
| **Odabir igrača i MP čekaonica** | Jedan ulazni prikaz po vizuelnom jeziku čarobnjaka, prije alatne trake partije. Izbor prikazuje ime, države i stanje mjesta. Čekaonica prikazuje ime partije, koga igraš, „Prisutni 2 od 4“ i koja mjesta čekaju. Treba dodati kratko postojeće uputstvo za pristup na istoj mreži. | Razlikuju se prisutnost prije početka, spremnost za potez usred partije, problem veze i zauzeto mjesto. Automatski ulazak ostaje zasnovan na postojećem stanju čekaonice. |
| **Okvir partije** | Lijeva sklopiva traka daje direktan ulaz u Središte, Mapu, Moju državu, Moje gradove, Moje vojske i Ratove i bitke. Ostala postojeća odredišta ostaju raspoređena po postojećim grupama, uključujući Gradove, Univerzitete, Inženjere, Diplomatiju, UN, Market, Statistiku i Hroniku. Gornji HUD stalno prikazuje partiju, državu, budžet, datum, potez, depeše i pauzu. Kontrola poteza ima stalno mjesto. | Aktivna stavka je prepoznatljiva po oznaci i obliku. Direktne rute, prečice, pristup tastaturom i ciljevi tutorijala imaju funkcionalne ekvivalente. |
| **Središte** | Stvarno ime države nosi naslov. „Za ovaj potez“ prikazuje postojeće odluke, predloge za pristanak, diplomatske ponude, ponude mira i aktivne ratove. „Od prošlog poteza“ vodi na hroniku i koristi datume ili oznake poteza iz postojećih podataka. Desno je sažeta karta i „Otvori mapu“. | Država, budžet, status poteza, depeše i ratovi su vidljivi na prvom prikazu. Učitavanje, greška i stvarno prazan red imaju različita stanja. |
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
                Središte ↔ Mapa ↔ Moja država ↔ postojeći moduli
~~~

| Stanje | SP | Obični MP |
| --- | --- | --- |
| Nova partija | Jedna država. Jezik je „Izaberi državu koju ćeš voditi“. | Dodaju se postojeći igrači i njihove države. Jezik je „Dodijeli države igračima“. |
| Ulazak | „Učitavamo tvoju državu“ dok se automatski zauzima mjesto. | „Izaberi igrača“, zatim status čekaonice kada je potrebna. Ako se igrač vraća na već potvrđeno mjesto, postojeći ulaz u partiju treba zadržati. |
| Aktivna igra | Fiksno dugme „Završi potez“, zatim „Obrada poteza…“. | Na istom mjestu „Spreman za potez“. Nakon potvrde vidljivo „Spremni 2 od 4“ kao zaseban status i postojeća akcija „Povuci spremnost“. Nakon početka obrade obje varijante koriste isti prikaz obrade. |
| Više država ili nedostupna država | Jedno postojeće vlasništvo, a ako učitavanje ili preuzimanje zakaže, jasan oporavak kroz postojeće ulaze. | Odabrana država ostaje vidljiva, sa izborom drugih država koje taj igrač vodi. Stanje bez dostupne države i aktivno mjesto na drugom računaru imaju odvojenu poruku. |

## Skice

Skice prikazuju položaj informacija i kontrola. Iznosi, potezi, nazivi i stanje igrača su primjeri.

### Središte u običnom MP-u · Atlas

~~~text
ARMISKOP · Balkan 1960  Jugoslavija  Oktobar 1960 · Potez 4  Budžet 320
Depeše (2)   [Pauza]                      Spremni 2 od 4  [Povuci spremnost]
─────────────────────────────────────────────────────────────────────────
▌ Središte (aktivno) │ Jugoslavija
  Mapa               │ Za ovaj potez                        Mapa scenarija
  Moja država        │ Odluke na čekanju (2)                [Otvori mapu]
  Moji gradovi       │ Predlozi za moj pristanak (1)
  Moje vojske        │ Dolazne diplomatske ponude (2)
  Ratovi i bitke     │ Ponude mira (1) · Aktivni ratovi (1)
  Diplomatija        │
  Ostali moduli      │ Od prošlog poteza · Potez 3           [Otvori hroniku]
~~~

U SP-u se na istom mjestu nalazi „Završi potez“. Tokom obrade oba moda prikazuju „Obrada poteza…“. Kada MP igrač još nije spreman, akcija je „Spreman za potez“, uz zaseban sažetak spremnosti.

### Čekaonica mrežne igre · Atlas

~~~text
ARMISKOP                           Balkan 1960 · Mrežna igra
───────────────────────────────────────────────────────────
Čekaonica                                       Prisutni 2 od 4
Igraš kao Ana · Jugoslavija

Igrač          Država                 Prisustvo
Ana            Jugoslavija            Prisutna · Ti
Marko          Rumunija               Prisutan
Milica         Bugarska               Čeka se
Ivan           Albanija               Čeka se

Partija počinje kada su sva mjesta zauzeta na svojim računarima.
[Promijeni sjedište]                                  [Učitaj drugu partiju]
~~~

### Detalj vojske · Štab

~~~text
ARMISKOP · Balkan 1960  Jugoslavija  Oktobar 1960 · Potez 4  Budžet 320
Depeše (2)   [Pauza]                                      [Završi potez]
─────────────────────────────────────────────────────────────────────────
  Središte          │ Moje vojske  ›  Prva armija
  Mapa              │ PRVA ARMIJA                          [Otvori mapu]
  Moja država       │ Država: Jugoslavija  ·  Sastav i stanje
▌ Moje vojske       │ ┌───────────────────────┬─────────────────────────┐
  Ratovi i bitke    │ │ Raspored vojske        │ Naoružanje izabranog   │
  Diplomatija       │ │ Postojeći organigram   │ čvora                  │
                    │ │ [Izaberi jedinicu]    │ Postojeće metrike       │
                    │ └───────────────────────┴────────────────────────╱
~~~

Štab koristi zajednički okvir i raspored detalja. Maslinaste podloge, zbijeni Source Sans 3, mreža karte i zasječen ugao samo glavnog panela daju mu vojni karakter.

## Redoslijed rada

1. **Pauzirati GM i GM multiplayer u novoj igri.** Koristiti jedan frontend izvor dostupnosti. `gameModeUi.js` i `NewGameScreen.jsx` već imaju mehanizam dostupnosti, a `WizardModeStep.jsx` ga treba primijeniti. Pokriti meni, korak moda, „Igraj na ovoj mapi“, praznu biblioteku i direktne URL-ove. Pauziran, stari ili nepoznat mod vodi na izbor dostupnog moda s kratkom porukom i zadržava valjan scenario. Forma traži izričit izbor SP ili običnog MP-a. Uskladiti REQ-SW-569, REQ-SW-579 i `homePageUi.test.js`.
2. **Popraviti greške iz prvog ciklusa.** Posebni tiketi i kriterijumi su u [#449](https://github.com/bagi002/ARMISKOP/pull/449).
3. **Uvesti tokene i lokalne fontove za cijelu igru.** Najprije primijeniti obje varijante na zajedničke komponente i postojeće površine, uključujući sačuvane GM partije. Provjeriti Standardnu i Roza temu u obje varijante prije reorganizacije pojedinačnih ekrana.
4. **Preurediti okvir partije i Središte** prvo u SP i običnom MP-u. Prioritet su budžet u HUD-u, lijeva navigacija, aktivni ratovi, ponude mira i stabilno mjesto kontrole poteza.
5. **Prenijeti raspored na Moju državu, vojske i ratove.** Srodni vojni prikazi koriste Štab.
6. **Preurediti glavni meni, novu igru i MP čekaonicu**, zatim katalog, biblioteku i ostale ekrane, uključujući Market, UN, odnose i statistiku. Dijakritici se uvode pri prelasku pojedinačnog ekrana. Dorada posebnog GM rasporeda dolazi kasnije.

Za implementaciju uskladiti REQ-004, REQ-005, REQ-006 i REQ-036, naročito REQ-SW-234, 569, 572, 579, 580, 583, 584, 598, 599, 602, 617, 632, 682 i 683. Vlasnik treba da dopuni REQ-002 novim vizuelnim opisom. Softverske izmjene prate odgovarajući blok, class i runtime dijagrami. [Zahtjevi visokog nivoa](../Docs/requirements/high_level_requirements.yaml) · [Softverski zahtjevi](../Docs/requirements/software_requirements.yaml) · [Blok](../Docs/architecture/block_diagram.puml) · [Class](../Docs/architecture/class_diagram.puml) · [Runtime](../Docs/architecture/runtime_diagram.puml)

### Prve provjere prototipa

| Proba | Uslov za prihvatanje |
| --- | --- |
| Novi igrač, SP | Sa čistim lokalnim stanjem nađe samostalnu igru, odabere scenario i državu, uđe pravo u Središte i otvori mapu bez ekrana za izbor mjesta. |
| Dva igrača, obični MP | Sa istog početnog prikaza pripreme ili učitaju mrežnu partiju. Status „prisutan“ u čekaonici i status „spreman“ u potezu imaju različite oznake. Igrač zna šta mu nedostaje i koji je njegov sljedeći korak. |
| Povratak i stari linkovi | Važeće SP/MP sačuvane partije se nastavljaju. GM i GM multiplayer su vidljivi kao „Uskoro“ na svim izborima za kreiranje. Sačuvane GM partije dostupne su u redovnom spisku. Njihovo otvaranje ne mijenja „Nastavi“ za SP i obični MP. Pauziran ili nepoznat parametar otvara izbor režima. |
| Jedan ekran, isti prioriteti | Na 1366 × 768 i 1920 × 1080 oba moda imaju isto mjesto za mapu, svoju državu, budžet, depeše, pauzu i kontrolu poteza. Aktivni ratovi i ponude mira imaju vidljivo mjesto u Središtu. Provjera s tastaturom, 125% povećanjem i smanjenim kretanjem, uključujući duge nazive i oba tematska podešavanja. |
| Neidealna stanja | Provjeriti nula sačuvanih partija, učitavanje, neuspješno preuzimanje mjesta, MP prekid veze, nemoć učitavanja odluka i stvarno prazan red. Poruka mora objasniti stanje i ponuditi radnju kad postoji. |

## Šta je preuzeto iz istraživanja

- **Civilization VII** daje primjer postavljanja identiteta igrača i istorijskog okvira kroz konkretne odabire pri ulasku. U ARMISKOP-u to postaju scenario, država i pregled sa postojećim početnim datumom. [Zvanični pregled modova](https://support.civilization.com/hc/en-us/articles/37236418646675-Civilization-VII-Game-Modes)
- **Age of Empires IV** pokazuje odvojene pripreme za samostalnu i mrežnu igru, uz mapu i postavke kao zajedničke pojmove. ARMISKOP zadržava svoj LAN tok i postojeći način ulaska. [Priprema samostalne partije](https://support.ageofempires.com/hc/en-us/articles/4898763114388-Testing-a-Mod) · [MP čekaonica](https://support.ageofempires.com/hc/en-us/articles/24392126344340-Cross-network-and-input-settings-for-Age-IV)
- **Victoria 3** koristi kartu kao prepoznatljivi vizuelni oslonac koji prati radnje i smanjuje takmičenje između mape i kontrola. ARMISKOP dobija vlastiti prelom početnog ekrana, u kojem odabrana država i odluke igrača dobijaju prednost. [Bilješke o grafičkom smjeru](https://www.paradoxinteractive.com/games/victoria-3/news/dev-diary-49-graphic-overview)
- **NN/G i Xbox** daju kriterijume za postepeno otkrivanje opcija, vidljiv status i razumljiv fokus. Primijenjeni su na dvije javne ulazne mogućnosti, odvajanje čekaonice i poteza i vidljive povratne putanje. [NN/G](https://www.nngroup.com/articles/progressive-disclosure/) · [Xbox UI navigacija](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/112)

**Impeccable** je korišćen za učitavanje konteksta i razradu površina koje se koriste za izbor i rad. **Frontend Design** je korišćen za kompoziciju, čitljiv naslov i kartografski motiv. **UI/UX Pro Max** je lokalno pretražen za raspored desktop igre, napredak kroz korake, povratak i stanja učitavanja. Pretraga je ponudila i 3D stil koji bi povećao cijenu i vizuelni teret ovog interfejsa, pa je uzet princip zajedničkog okvira i vidljivog napretka. **Web Design Guidelines** korišćen je za semantiku fokusa, statusa, navigacije i obrade forme.
