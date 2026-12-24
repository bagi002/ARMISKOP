# UI/UX poboljšanja: tiketi po težini

Tiketi nastali iz [UI/UX analize verzije 2.18.0](https://bagi002.github.io/ARMISKOP/), zajedno sa ranije otvorenim tiketima. Stanje na dan 22.12.2026; važeće stanje je na GitHubu.

**Težina mjeri veličinu izmjene u prikazu (UI/UX), od I (lako) do IV (teško).** Obim posla na serveru nije uračunat. Gdje je velik, to piše u tiketu.

| Težina | Značenje | Tiketa |
| --- | --- | ---: |
| [IV](https://github.com/bagi002/ARMISKOP/issues?q=is%3Aopen%20label%3A%22UI/UX%20te%C5%BEina%3A%20IV%20%28te%C5%A1ko%29%22) | teško: više ekrana ili nov način rada kroz cijelu igru | 7 |
| [III](https://github.com/bagi002/ARMISKOP/issues?q=is%3Aopen%20label%3A%22UI/UX%20te%C5%BEina%3A%20III%20%28slo%C5%BEeno%29%22) | složeno: nov ekran ili preuređen cijeli modul | 16 |
| [II](https://github.com/bagi002/ARMISKOP/issues?q=is%3Aopen%20label%3A%22UI/UX%20te%C5%BEina%3A%20II%20%28umjereno%29%22) | umjereno: jedan ekran ili jedan zajednički dio dobija novo ponašanje | 29 |
| [I](https://github.com/bagi002/ARMISKOP/issues?q=is%3Aopen%20label%3A%22UI/UX%20te%C5%BEina%3A%20I%20%28lako%29%22) | skoro trivijalno: jedna komponenta, tekst, boja ili redoslijed | 22 |

## Predloženi redoslijed

1. **Tačni podaci:** [#868](https://github.com/bagi002/ARMISKOP/issues/868), [#870](https://github.com/bagi002/ARMISKOP/issues/870), [#871](https://github.com/bagi002/ARMISKOP/issues/871), [#872](https://github.com/bagi002/ARMISKOP/issues/872), [#878](https://github.com/bagi002/ARMISKOP/issues/878) i [#930](https://github.com/bagi002/ARMISKOP/issues/930). Bez njih novi ekrani pokazuju pogrešne brojeve.
2. **Male izmjene koje se odmah vide:** [#902](https://github.com/bagi002/ARMISKOP/issues/902) i tiketi težine I.
3. **Tok poteza:** [#901](https://github.com/bagi002/ARMISKOP/issues/901), [#879](https://github.com/bagi002/ARMISKOP/issues/879), [#880](https://github.com/bagi002/ARMISKOP/issues/880), [#887](https://github.com/bagi002/ARMISKOP/issues/887).
4. **Prazni ekrani:** [#888](https://github.com/bagi002/ARMISKOP/issues/888), [#889](https://github.com/bagi002/ARMISKOP/issues/889), [#883](https://github.com/bagi002/ARMISKOP/issues/883), [#893](https://github.com/bagi002/ARMISKOP/issues/893), [#895](https://github.com/bagi002/ARMISKOP/issues/895).
5. **Snaga i utisak:** [#903](https://github.com/bagi002/ARMISKOP/issues/903), [#881](https://github.com/bagi002/ARMISKOP/issues/881), [#890](https://github.com/bagi002/ARMISKOP/issues/890), [#900](https://github.com/bagi002/ARMISKOP/issues/900), [#884](https://github.com/bagi002/ARMISKOP/issues/884).

## Težina IV

| Tiket | Naslov | Prioritet | Prilog |
| --- | --- | --- | --- |
| [#863](https://github.com/bagi002/ARMISKOP/issues/863) | [Task] BOlje upravljanje armijom | Hitno |  |
| [#879](https://github.com/bagi002/ARMISKOP/issues/879) | Središte: jedan spisak „Za ovaj potez“ koji pune svi dijelovi igre | Visok | [01](01-za-ovaj-potez.md) |
| [#880](https://github.com/bagi002/ARMISKOP/issues/880) | Poslije poteza jedan ekran „Izvještaj poteza“ umjesto više prozora | Visok | [02](02-izvjestaj-poteza.md) |
| [#881](https://github.com/bagi002/ARMISKOP/issues/881) | Mapa: animirati kretanje vojske, promjenu teritorije i borbu | Srednji | [05](05-animacije-i-prelazi.md) |
| [#883](https://github.com/bagi002/ARMISKOP/issues/883) | Odnosi: sedam kartica svesti na Države, Pregovore i Arhivu | Srednji | [10](10-odnosi.md) |
| [#884](https://github.com/bagi002/ARMISKOP/issues/884) | Nova igra: izbor države kao prva prava odluka | Srednji | [13](13-nova-igra.md) |
| [#882](https://github.com/bagi002/ARMISKOP/issues/882) | Editor mapa prebaciti na Komandni sto | Nizak | [16](16-editor-mapa.md) |

## Težina III

| Tiket | Naslov | Prioritet | Prilog |
| --- | --- | --- | --- |
| [#886](https://github.com/bagi002/ARMISKOP/issues/886) | „Kreiraj rat“ pretvoriti u „Objavi rat“ sa odnosom snaga i posljedicama | Visok | [07](07-objava-rata.md) |
| [#887](https://github.com/bagi002/ARMISKOP/issues/887) | Iste zahtjeve republika spojiti u jednu zajedničku odluku | Visok | [03](03-zahtjevi-republika.md) |
| [#888](https://github.com/bagi002/ARMISKOP/issues/888) | Odbrana: spojiti skoro prazne kartice u jedan pregled | Visok | [08](08-odbrana.md) |
| [#892](https://github.com/bagi002/ARMISKOP/issues/892) | Raspored vojske: čitljivije kartice jedinica | Visok | [12](12-raspored-i-naredbe.md) |
| [#896](https://github.com/bagi002/ARMISKOP/issues/896) | Pregovor o nabavci: ponuda i kontraponuda jedna pored druge | Visok |  |
| [#885](https://github.com/bagi002/ARMISKOP/issues/885) | Uvesti nove vrste događaja i odluka | Srednji | [04](04-novi-dogadjaji.md) |
| [#889](https://github.com/bagi002/ARMISKOP/issues/889) | Ekonomija: spojiti Obračun sa Raspodjelom i Dugove sa Obavezama | Srednji | [09](09-ekonomija.md) |
| [#890](https://github.com/bagi002/ARMISKOP/issues/890) | Poseban ekran za velike trenutke partije | Srednji | [05](05-animacije-i-prelazi.md) |
| [#891](https://github.com/bagi002/ARMISKOP/issues/891) | Brza pretraga cijele igre na Ctrl+K | Srednji | [14](14-brza-pretraga.md) |
| [#893](https://github.com/bagi002/ARMISKOP/issues/893) | Ratovi: u miru prikazati prijetnje i saveznike | Srednji | [11](11-ratovi-i-bitke.md) |
| [#894](https://github.com/bagi002/ARMISKOP/issues/894) | Tuđa država: poređenje sa mojom državom i jasna korist ambasade | Srednji |  |
| [#895](https://github.com/bagi002/ARMISKOP/issues/895) | UN: ulazni ekran pokazuje šta se glasa i šta to znači za mene | Srednji |  |
| [#897](https://github.com/bagi002/ARMISKOP/issues/897) | Svijet: tabelu Države svesti sa 13 na 6 kolona | Srednji |  |
| [#898](https://github.com/bagi002/ARMISKOP/issues/898) | Ploča visoka koliko i sadržaj, bez praznih površina od 900 px | Srednji |  |
| [#865](https://github.com/bagi002/ARMISKOP/issues/865) | Kompanije: prebaciti registar i dosije na Komandni sto | Nizak |  |
| [#877](https://github.com/bagi002/ARMISKOP/issues/877) | Fabrike: prebaciti registar na Komandni sto i dodati ulaz u meni | Nizak |  |

## Težina II

| Tiket | Naslov | Prioritet | Prilog |
| --- | --- | --- | --- |
| [#858](https://github.com/bagi002/ARMISKOP/issues/858) | [Feature] Vidljivost | Visok |  |
| [#868](https://github.com/bagi002/ARMISKOP/issues/868) | Središte: „Ništa ne čeka“ dok ponuda u Nabavci ističe u istom potezu | Visok |  |
| [#869](https://github.com/bagi002/ARMISKOP/issues/869) | Vlada konfederacije: nijedan ministar se ne može imenovati, a objašnjenje je pogrešno | Visok |  |
| [#878](https://github.com/bagi002/ARMISKOP/issues/878) | Najavljeni saldo ne uključuje ulaganja ministara (razlika 1,6 miliona EUR) | Visok |  |
| [#901](https://github.com/bagi002/ARMISKOP/issues/901) | Provjera prije „Završi potez“ kad nešto propada | Visok | [02](02-izvjestaj-poteza.md) |
| [#902](https://github.com/bagi002/ARMISKOP/issues/902) | Kratki prelazi na dugmadima, karticama i panelima | Visok | [05](05-animacije-i-prelazi.md) |
| [#910](https://github.com/bagi002/ARMISKOP/issues/910) | Mapa: tri glavne naredbe jedinice istaknuti, ostale odvojiti | Visok | [12](12-raspored-i-naredbe.md) |
| [#873](https://github.com/bagi002/ARMISKOP/issues/873) | Tekst bez č, ć, š, ž, đ u obračunu, pregovorima, Hronici i nazivima | Srednji |  |
| [#899](https://github.com/bagi002/ARMISKOP/issues/899) | Trajna pravila za zahtjeve koji se ponavljaju | Srednji | [03](03-zahtjevi-republika.md) |
| [#900](https://github.com/bagi002/ARMISKOP/issues/900) | Dodati zvuk: pet osnovnih zvukova i jačinu u Podešavanjima | Srednji | [06](06-zvuk.md) |
| [#903](https://github.com/bagi002/ARMISKOP/issues/903) | Pokazati promjenu podataka: odbrojavanje kase i označeni redovi | Srednji | [05](05-animacije-i-prelazi.md) |
| [#905](https://github.com/bagi002/ARMISKOP/issues/905) | Središte: četiri pokazatelja države u desnoj koloni | Srednji |  |
| [#906](https://github.com/bagi002/ARMISKOP/issues/906) | Središte: prvo vijesti o mojoj državi | Srednji |  |
| [#908](https://github.com/bagi002/ARMISKOP/issues/908) | Tutorijal: ponuditi jednom, a poslije mali znak „?“ | Srednji |  |
| [#911](https://github.com/bagi002/ARMISKOP/issues/911) | Mapa: otvoriti na mojoj državi, dovoljno blizu za čitanje | Srednji |  |
| [#912](https://github.com/bagi002/ARMISKOP/issues/912) | Narod: pokazati gdje su inženjeri i šta rade | Srednji |  |
| [#914](https://github.com/bagi002/ARMISKOP/issues/914) | Ekonomija: jedna računica i grafikon kase za 12 poteza | Srednji | [09](09-ekonomija.md) |
| [#915](https://github.com/bagi002/ARMISKOP/issues/915) | Odnosi: velika skala sa pragovima i sklopljene republike | Srednji | [10](10-odnosi.md) |
| [#917](https://github.com/bagi002/ARMISKOP/issues/917) | Dosije rata: jedna tabela obje strane i tok rata | Srednji | [11](11-ratovi-i-bitke.md) |
| [#918](https://github.com/bagi002/ARMISKOP/issues/918) | Bitka: karta na radijusu borbe i jasniji naziv „Ko je bliži porazu“ | Srednji | [11](11-ratovi-i-bitke.md) |
| [#920](https://github.com/bagi002/ARMISKOP/issues/920) | Fabrika: jedan klizač za ulaganje sa prikazom učinka | Srednji |  |
| [#904](https://github.com/bagi002/ARMISKOP/issues/904) | Obrada poteza: pokazati šta se upravo dešava | Nizak | [15](15-brzina.md) |
| [#907](https://github.com/bagi002/ARMISKOP/issues/907) | Hronika: naslovna priča po uticaju na igrača i radnja ispod teksta | Nizak |  |
| [#909](https://github.com/bagi002/ARMISKOP/issues/909) | Podešavanja: veličina teksta i otvaranje Hronike | Nizak |  |
| [#913](https://github.com/bagi002/ARMISKOP/issues/913) | Narod: radnja u panelu izabranog grada umjesto u 128 redova | Nizak |  |
| [#916](https://github.com/bagi002/ARMISKOP/issues/916) | General: tri gotova stila iznad osam opcija | Nizak |  |
| [#919](https://github.com/bagi002/ARMISKOP/issues/919) | Nabavka: pregovori i tenderi u jednom spisku „U toku“ | Nizak |  |
| [#921](https://github.com/bagi002/ARMISKOP/issues/921) | Statistika: početni izbor suparnika i oznake velikih događaja | Nizak |  |
| [#922](https://github.com/bagi002/ARMISKOP/issues/922) | Biblioteka partija: moja država, kasa i današnja karta | Nizak | [13](13-nova-igra.md) |

## Težina I

| Tiket | Naslov | Prioritet | Prilog |
| --- | --- | --- | --- |
| [#871](https://github.com/bagi002/ARMISKOP/issues/871) | Nabavka: „GM uvid“ sa maržom prodavca vidi se igraču | Visok |  |
| [#930](https://github.com/bagi002/ARMISKOP/issues/930) | Dosije vojske: manjak opreme uvijek u „Potrebna pažnja“ | Visok |  |
| [#864](https://github.com/bagi002/ARMISKOP/issues/864) | [Bug] Ucirtavanje stranice mape | Srednji |  |
| [#870](https://github.com/bagi002/ARMISKOP/issues/870) | Konfederacija ima 0 km² na Pregledu, Teritoriji i u UN | Srednji |  |
| [#872](https://github.com/bagi002/ARMISKOP/issues/872) | Pregled države: stanovništvo istovremeno opada i raste | Srednji |  |
| [#923](https://github.com/bagi002/ARMISKOP/issues/923) | Skratiti obradu poteza u kasnoj partiji | Srednji | [15](15-brzina.md) |
| [#924](https://github.com/bagi002/ARMISKOP/issues/924) | Ukloniti duple zahtjeve pri otvaranju ekrana | Srednji | [15](15-brzina.md) |
| [#926](https://github.com/bagi002/ARMISKOP/issues/926) | Vojna snaga: Pregled i dosije vojske pokazuju različite poene | Srednji |  |
| [#927](https://github.com/bagi002/ARMISKOP/issues/927) | Depeša o penziji ministra: glavno dugme „Imenuj novog“ | Srednji |  |
| [#928](https://github.com/bagi002/ARMISKOP/issues/928) | Pregled: „Preuzmi republiku“ premjestiti u sklopljen red | Srednji |  |
| [#929](https://github.com/bagi002/ARMISKOP/issues/929) | Vojske: odmah otvoriti prvu vojsku | Srednji |  |
| [#931](https://github.com/bagi002/ARMISKOP/issues/931) | Isti odnos ima dva naziva: „Neutralni“ i „Negativan“ | Srednji | [10](10-odnosi.md) |
| [#936](https://github.com/bagi002/ARMISKOP/issues/936) | Scenariji: prvo oni koji se mogu igrati | Srednji |  |
| [#874](https://github.com/bagi002/ARMISKOP/issues/874) | Boja promjene ne prati značenje (nezaposlenost, 0 EUR) | Nizak |  |
| [#875](https://github.com/bagi002/ARMISKOP/issues/875) | Dosije rata: traka sa činjenicama je odsječena | Nizak |  |
| [#876](https://github.com/bagi002/ARMISKOP/issues/876) | Sitne greške prikaza: Pauza, Završi potez, Narod, Bitka, km², font | Nizak |  |
| [#925](https://github.com/bagi002/ARMISKOP/issues/925) | Učitavati kod po ekranima umjesto jednog fajla od 2,25 MB | Nizak | [15](15-brzina.md) |
| [#932](https://github.com/bagi002/ARMISKOP/issues/932) | Raspored vojske: zamijeniti „Holding“, „Default“ i „Direktno“ | Nizak | [12](12-raspored-i-naredbe.md) |
| [#933](https://github.com/bagi002/ARMISKOP/issues/933) | UN: „Isključenje“ skloniti sa kartice svake članice | Nizak |  |
| [#934](https://github.com/bagi002/ARMISKOP/issues/934) | Univerziteti i Inženjeri: početni prikaz „Moji“ | Nizak |  |
| [#935](https://github.com/bagi002/ARMISKOP/issues/935) | Statistika: okrugle vrijednosti na osi grafikona | Nizak |  |
| [#937](https://github.com/bagi002/ARMISKOP/issues/937) | Središte i Pregled: isto prikazati susjede na karti | Nizak |  |

## Odluke koje čekaju vlasnika

- [#869](https://github.com/bagi002/ARMISKOP/issues/869): smije li konfederacija preuzeti ministra iz vlade republike.
- [#885](https://github.com/bagi002/ARMISKOP/issues/885): koji događaji ulaze u prvi paket i koliki su iznosi.
