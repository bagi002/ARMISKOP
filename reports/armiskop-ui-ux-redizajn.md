# Okvirni izvještaj o UI/UX redizajnu ARMISKOP-a

19. decembar 2026.

Predlažem da redizajn počne rasporedom i navigacijom kroz jednu partiju. Prvi prototip treba da poveže **Središte → Mapa → detalj države ili grada → povratak**. Taj tok pokazuje gdje igračeva pažnja prelazi sa pregleda na konkretan zadatak i koliko prostora treba dati svakom panelu. Na odabranom rasporedu zatim treba potvrditi vizuelni stil.

Obim buduće implementacije je desktop frontend. U njega ulaze raspored, stilovi i lokalno ponašanje navigacije, filtera, panela i fokusa. Postojeći backend, API ugovori, podaci, ovlašćenja i pravila simulacije služe kao granica redizajna.

## Zatečeno stanje

| Područje | Šta već postoji | Šta vrijedi provjeriti u prototipu |
| --- | --- | --- |
| Okvir partije | HUD, sklopiva komandna traka, prečice, meni pauze i dva navigaciona profila. | Može li igrač iz HUD-a brže razabrati koju partiju i državu kontroliše, gdje je u igri i šta trenutno čeka? |
| Središte | Zaglavlje sa kontrolom poteza, pokazatelji, depeše, uputstvo za mod, igračev pregled države i red dolaznih poruka ili GM rang-liste. | Poredak panela i vidljivost postojećih odluka kojima se igrač treba baviti prije narednog poteza. |
| Mapa | Puni radni prostor sa alatnom trakom, legendom i promjenjivim plutajućim panelom za selekciju, jedinice ili bazu. | Koliko mape se vidi dok je panel otvoren, šta treba da ostane vidljivo i kako Esc i povratak utiču na kontekst. |
| Države, gradovi i vojske | Zasebne rute i prikazi za podatke, detalje, tabele i radnje. | Dosljedan položaj naziva, sažetka, navigacije unutar detalja, filtera i primarnih akcija. |
| Dizajn sistem | Zajednički CSS tokeni, Standardna i Roza tema, komponente kao što su GamePanel, GameModal, DataTable i GameTabs, te razvojni pregled na /dev/ui. | Mogu li iste komponente dobiti jasniju hijerarhiju, ravnomjernije razmake i čitljiva stanja u obje teme? |

Pregled je zasnovan na čitanju repozitorija, pa su UX problemi u tabeli hipoteze za prototip i ručnu provjeru. Relevantne polazne tačke su [rute](../frontend/src/App.jsx), [okvir partije](../frontend/src/components/shell/GameShell.jsx), [Središte](../frontend/src/pages/SimulationHomePage.jsx), [mapa](../frontend/src/components/map/SimulationMapView.jsx), [tokeni](../frontend/src/styles/ui-tokens.css) i [UI komponente](../frontend/src/components/ui/).

## Predložena organizacija

- **HUD i navigacija.** U gornjoj traci grupisati identitet partije, datum, potez i postojeću kontrolu poteza ili spremnosti. Lijeva navigacija daje stalni pristup modulima uz vidljive nazive aktivne stavke i putanju do detalja. GM i igrač dobijaju isti raspored sa postojećim skupovima dostupnih odredišta.
- **Središte.** Igraču prvo pokazati njegovu državu, otvorene odluke i depeše povezane s njegovim potezom. GM-u prvo pokazati stanje svijeta, odluke na čekanju ako ih postojeći prikaz izlaže i sažetak depeša. Rang-liste i uputstvo za mod mogu biti niže. Sama kontrola poteza treba imati jedno vidljivo mjesto na ekranu i jasno stanje dok obrada traje.
- **Mapa i kontekstualni panel.** Mapa zauzima glavni radni prostor. Odabirom grada ili države otvara se desni panel sa sažetkom i vezom na puni detalj. Kao polaznu varijantu testirati fiksni panel na širem ekranu i preklopni panel na užem desktopu. Legenda i alati moraju ostati dohvatljivi uz otvoren detalj. Redoslijed zatvaranja i povratak na prethodni izbor treba provjeriti uz postojeće komande mape.
- **Liste, detalji i modali.** Liste koriste ujednačene filtere i tabele. Detalj koristi naslov entiteta, kratak sažetak i kartice za tematske cjeline. Sažetak se čita u panelu, širi zadatak dobija punu stranicu, a potvrda ili kratka forma dobija modal sa vidljivim fokusom i povratkom fokusa po zatvaranju. [NN/G o postepenom otkrivanju opcija](https://www.nngroup.com/articles/progressive-disclosure/) · [W3C obrazac za modale](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)

Alternativa za prototip je **mapa kao primarni ulaz u partiju**, sa sažetkom poteza uz mapu. Vrijedi je skicirati paralelno sa Središtem kao ulazom. Središte je početna preporuka jer olakšava čitanje odluka i depeša i koristi postojeće rute i podatke. Obje skice treba ocijeniti kroz isti zadatak prije odluke.

## Vizuelni smjer

Tamna grafitna osnova sa umjerenim zelenim i sivim akcentima prati postojeći identitet igre. Jedan akcenat dobija primarna akcija. Status se prikazuje tekstom ili ikonom uz boju, a boje država i mape zadržavaju značenje koje imaju u simulaciji. Sažetiji naslovi i tabularne cifre olakšavaju prelet preko tabela. Tabele i alatne trake mogu biti zbijene, uz više prostora oko odluka, upozorenja i formi. Obje teme treba izgraditi kroz postojeće semantičke tokene i provjeriti kontrast i fokus na stvarnim podacima. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## Predložene faze i provjera

1. Popisati dostupne radnje i rute u GM i igračkom profilu te skicirati dva rasporeda. Usporediti put od ulaska u partiju do relevantne odluke i od mape do detalja države ili grada.
2. Prototipirati Središte, mapu i jedan detalj koristeći postojeće podatke. Na 1366 × 768 i 1920 × 1080 provjeriti koliko se sadržaja vidi, broj koraka do zadatka, čitljivost tabele i vidljivost mape dok je panel otvoren.
3. Potvrditi tipografiju, boje, razmake i stanja na jednoj tabeli, formi i modalu. Provjeriti Standardnu i Roza temu, tastaturu, povratak fokusa, Esc, smanjeno kretanje, učitavanje, grešku i prazan rezultat. Za igrački i GM tok potvrditi postojeća pravila prikaza i jedan poziv po akciji za kontrolu poteza.
4. Prenositi usvojene obrasce po modulima. Početi državama, gradovima i vojskama, zatim obraditi ekonomiju, diplomatiju i ostale prikaze uz provjeru direktnih linkova, prečica, tutorijala, povratka iz detalja i osvježavanja nakon poteza.

Polazni zahtjevi su REQ-002 za izgled i REQ-006 za pregled partije, uz REQ-004 za kasniji rad na glavnom meniju. Za prototip su posebno relevantni REQ-SW-571/572 (tokeni i okvir), 586 (mapa), 592/593 (komponente i stilovi), 598–600 i 602 (navigacija i sadržaj Središta po ulozi) i 682 (tutorijal). U fazi implementacije konkretne promjene treba uskladiti sa [softverskim zahtjevima](../Docs/requirements/software_requirements.yaml) i [blok](../Docs/architecture/block_diagram.puml), [class](../Docs/architecture/class_diagram.puml) i [runtime dijagramom](../Docs/architecture/runtime_diagram.puml).

## Istražene i instalirane Codex vještine

Podaci o popularnosti su snimak dobijen preko GitHub API-ja 19. decembra 2026. Zvjezdice pripadaju repozitorijima. Kataloške instalacije pripadaju pojedinačnim vještinama. Odabir je zasnovan na primjeni u ARMISKOP-u i dopunjavanju vještina. [Katalog Skills.sh](https://skills.sh/)

| Vještina | Signal popularnosti | Uloga u redizajnu |
| --- | --- | --- |
| [Impeccable](https://github.com/pbakaus/impeccable) | oko 128.000 zvjezdica | Vodi skiciranje rasporeda i kritiku prototipa. Najkorisniji za hijerarhiju Središta, ponašanje panela i urednički pregled. |
| [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | oko 165.000 zvjezdica | Lokalni katalog za sažete desktop prikaze, kombinacije fontova, palete i grafikone. Pomaže uporediti opcije i uskladiti izbor s postojećim tokenima. |
| [Frontend Design](https://skills.sh/anthropics/skills/frontend-design) | oko 1,3 miliona kataloških instalacija | Razrađuje kompoziciju, tipografiju i vizuelni karakter već odabranog rasporeda. |
| [Web Design Guidelines](https://skills.sh/vercel-labs/agent-skills/web-design-guidelines) | oko milion kataloških instalacija | Pregled pristupačnosti i UX-a u implementaciji, posebno fokusa, obrazaca, poruka o greškama i kontrola u panelima. |

[React Best Practices](https://skills.sh/vercel-labs/agent-skills/vercel-react-best-practices) je pregledan kao moguća dopuna za kasniju React optimizaciju. Za ovaj obim prednost imaju vještine koje direktno pomažu oko rasporeda, vizuelnog smjera i pristupačnosti.

Četiri odabrane vještine instalirane su u korisnički direktorijum `~/.codex/skills`, na fiksiranim revizijama izvora (Impeccable `46fe6de8d5e7`, UI/UX Pro Max `c5ba382c024c`, Frontend Design `c82f95bc9d46`, Web Design Guidelines `18e8440f8e9e`). Instalirani su direktorijumi pojedinačnih vještina. Impeccable je preuzet kao samostalna vještina, a njegov opcioni sistem hookova i izvršni engine nisu pokretani. Vještine postaju dostupne u narednom Codex razgovoru ili poruci.
