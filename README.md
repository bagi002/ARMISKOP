# ARMISKOP

ARMISKOP je web aplikacija za simulaciju virtuelnog vojno-politickog sveta.
Korisnik je game master ("bog simulacije") koji vodi ceo svet i odluke svih drzava.
Glasanja u UN, sankcije i mirovni sporazumi prikazuju stavove aktera i posledice
njihovih odluka, kako bi simulirani svet bio uverljiv i pregledan.

U ovoj fazi implementiran je osnovni kostur sistema sa:
- React frontend aplikacijom
- Node.js + Express backend API-jem
- SQLite skladistenjem podataka za simulacije

## Trenutno implementirano
- Pocetna stranica sa naslovom, opisom i akcijama
- Aktivno dugme za pregled postojecih simulacija
- Stranica za kreiranje simulacije
  - naziv simulacije
  - pocetna godina
  - automatsko dodavanje narednog polja za drzavu cim je prethodna drzava popunjena
  - unos obicne drzave sa budzetom u EUR i teritorijom u km^2 (1 km^2 = 1 jedinica)
  - unos konfederacije vec pri kreiranju simulacije, sa novokreiranim clanicama, njihovim budzetima, teritorijama i procentom budzeta ka konfederaciji
- Automatsko preusmeravanje posle kreiranja na pocetnu stranicu nove simulacije
- Stranica pregleda sacuvanih simulacija sa otvaranjem i brisanjem konkretne simulacije uz potvrdu
- Pocetna stranica simulacije sa:
  - nazivom simulacije
  - trenutnim mesecom i godinom u igri
  - brojem drzava
  - brojem vojski
  - tri top tabele (budzet, teritorija, poeni) prikazane jednu pored druge
  - levim side menijem koji je kontekstualan:
    - van simulacije: globalna navigacija
    - u simulaciji: meni modula + akcija "Napusti simulaciju"
  - jednolinijskim prikazom teksta stavki menija (bez prelamanja)
  - vizuelno istaknute stavke modula koje su jos uvek "Uskoro"
  - vecim i vizuelno istaknutim dugmetom "Sledeci potez" desno uz naziv simulacije
  - prikazom teritorije kao km² (superscript)
  - poenima drzava izracunatim kao zbir poena svih njihovih vojski
  - klikom na "Sledeci potez" koji:
    - ako postoje aktivne bitke za obradu, prvo otvara prozor "Obracun bitaka" (REQ-SW-090): svaka bitka je
      sklopivi blok sa sazetkom (ukljucujuci odnos snaga na kopnu i u vazduhu u procentima); panel "Snaga pred
      krug" prikazuje ATK, DEF, HELTH i efektivni fond obe strane za kopno i vazduh sa trakom i odnosom
      napad : odbrana u procentima; gubici su prikazani zbirno po kategorijama naoruzanja za napad i odbranu, a
      gubici svake kategorije i pomeraj fronta koriguju se dugmadima -10% / +10% u odnosu na predlog (uz
      povratak na predlog i zivi prikaz da li se bitka zavrsava); potez se izvrsava tek po odobrenju obracuna
      svih bitaka
    - uvecava budzet svake drzave za 2 * broj teritorija
    - racuna bruto prihod poteza svake drzave (`2 * broj teritorija` + porez gradova + profit fabrika, REQ-SW-124)
    - primenjuje doprinos clanica ka konfederaciji prema procentu njihovog bruto prihoda poteza
    - naplacuje po jednu aktivnu kreditnu ratu (duznik -> poverilac) za svaki otvoren kredit
    - naplacuje po jednu ratu svake aktivne reparacije ugovorene mirovnim sporazumom
    - naplacuje danak iz mirovnih sporazuma (procenat bruto prihoda poteza platioca) dok obaveza traje
    - naplacuje UN taksu clanicama prema rezolucijama koje su usvojene i nisu stavljene van snage; osnovica je bruto prihod tog poteza (teritorija + porez gradova + profit fabrika; za konfederaciju doprinosi koje prima), bez obzira na trenutno stanje budzeta, kredite i druge tokove
    - procentualna UN taksa se naplacuje i kada je budzet clanice nula ili negativan; redovni i aktivni sankcijski procenti se sabiraju
    - naplacuje novcanu kaznu clanicama koje krse obaveze iz vazecih UN rezolucija
    - naplacuje po jednu aktivnu MMF ratu clanicama koje imaju otvoren MMF kredit i vraca sredstva u UN trezor
    - isplacuje po jednu ratu ekonomske pomoci iz UN trezora za svaku vazecu UN meru "Ekonomska pomoc" (bez dovoljno sredstava isplata se odlaze)
    - naplacuje porez gradova (1 EUR po nezaposlenom, 2 EUR po zaposlenom) i profit fabrika, pa racuna smrtnost,
      rodjene na nivou sveta raspodeljene po infrastrukturi, migracije unutar drzave i degradaciju infrastrukture
      i fabrika (REQ-SW-114/115/123)
    - racuna stanje naoruzanja iz starosti (REQ-009, REQ-SW-024/105): svaki stack i ponuda cuvaju
      bazne parametre (`base_attack/defense/health`), a trenutne performanse su `bazni parametri x stanje`;
      stanje zavisi samo od starosti u mesecima, pa se umanjenja ne gomilaju
      - vojska (od datuma kupovine, umanjeno za podmladjivanje modernizacijom): 1.5% godisnje do 10 godina,
        3% godisnje od 10 do 20, 5% godisnje posle 20; stanje nikad ispod 25%
      - market (od datuma izlaska ponude): 1% / 2% / 4% godisnje u istim pojasevima; najmanje 40%;
        povucena ponuda zadrzava stanje sa datuma povlacenja
      - kada tabela naoruzanja vojske objedini vise stackova istog oruzja u jedan red, kolona Stanje
        prikazuje prosek stanja tih stackova ponderisan kolicinom
      - cena se uvek ponovo izvodi iz trenutnih performansi; kupljeno naoruzanje preuzima trenutne
        performanse ponude kao svoje bazne parametre
    - obracunava nabavku i proizvodnju sedam AI kompanija u istoj transakciji: dospele rate, proizvodnju
      po linijama, predaju placenih serija, penale, troskove, projekte, operativne politike i ucenje
      agenata; posle commit-a sledi sjednica uprave svake firme (vidi "AI kompanije" ispod)
    - pre ekonomskih mutacija izvrsava po jedan odobreni borbeni krug svake aktivne bitke koja nije zamrznuta
      vazecim privremenim prekidom vatre,
      stabilnim redosledom po ID-u bitke, i automatski zatvara bitke i ratove koji
      ispune uslov zavrsetka; jedinstveno ogranicenje po bitci i potezu sprecava
      dvostruku obradu istog kruga
    - pomera datum simulacije za 3 meseca unapred
    - uvecava trajni redni broj poteza koji se koristi za in-game trajanje ratova
      i za hladjenje od 3 poteza izmedju bitaka istog rata
- Racunanje poena (REQ-018, REQ-SW-021):
  - poeni jedinice naoruzanja (indeks borbene moci): `(ATK x 1.0 + DEF x 0.8 + HELTH x 0.3) / 3`
    (jedinstvena formula u `shared/weapons/weaponPoints.js`, ista u backendu, SQL upitima i frontendu)
  - poeni vojske: zbir poena svih stackova naoruzanja u toj vojsci
  - poeni drzave: zbir poena svih vojski te drzave
- Stranica "Drzave u simulaciji" (`/simulations/:simulationId/states`) sa:
  - dugmetom "Kreiraj drzavu" i iskacucim prozorom
  - toolbar metrikama (ukupno drzava, broj konfederacija, broj clanica)
  - izborom tipa drzave (obicna drzava ili konfederacija)
  - tabelarnim prikazom svih drzava i konfederacija
  - stilom kartice i tabele uskladjenim sa stranicom "Vojske"
  - sortiranjem po svim kolonama tabele
  - kolonom poena sa prikazom zaokruzenim na ceo broj
  - kolonom Stanovnistvo (bez kolona Prihod / potez, BDP po stanovniku, Savez i Akcije; BDP po stanovniku je na
    stranici drzave i u Statistici) - REQ-SW-129
  - kolonama za kategorije naoruzanja (oklopna vozila, artiljerija, tenkovi, PVO, helikopteri, avioni)
  - vizuelnim tagovima konfederacija i drzava clanica konfederacije
  - kod konfederacije, tag prikazuje tekst "Konfederacija"
  - kod clanica, tag prikazuje naziv konfederacije kojoj drzava pripada
  - svaka konfederacija ima svoju boju taga, a istu boju koriste i tagovi svih njenih clanica
  - istim stilom bojenja redova za obicne drzave, konfederacije i clanice
  - modalom za transfer budzeta izmedju drzava (bespovratno ili kredit)
  - kreditnim transferima sa kamatom i brojem rata koji se automatski vracaju kroz naredne poteze
  - panelom za pregled aktivnih i zatvorenih transfera/kredita
  - klikom na red za uredjivanje podataka drzave kroz modal
  - uredjivanjem naziva svake drzave
  - opcijom "Obrisi drzavu" u edit modalu
  - brisanjem dozvoljenim samo ako drzava nema vojske i nema teritorije
  - za konfederacije: dodavanje/uklanjanje clanica i procenat budzeta po potezu za svaku clanicu
  - pretvaranjem postojece obicne drzave u konfederaciju kroz podelu njene teritorije na novokreirane clanice
  - pravilom da jedna drzava ne moze biti clanica dve konfederacije
- Stranica "Vojske" (`/simulations/:simulationId/armies`) sa:
  - tabelarnim prikazom svih vojski u simulaciji
  - kolonama: naziv vojske, drzava, poeni i broj naoruzanja po kategorijama
  - kolonom poena sa prikazom zaokruzenim na ceo broj
  - sortiranjem po svim kolonama (podrazumevano po poenima opadajuce)
  - dugmetom "Kreiraj vojsku" koje otvara modal
  - modalnim unosom nove vojske (naziv + izbor drzave kojoj vojska pripada)
  - klikom na red vojske za prelazak na stranicu konkretne vojske
- Stranica "Ratovi i bitke" (`/simulations/:simulationId/wars`) - REQ-019, REQ-027:
  - aktivnom stavkom u meniju simulacije
  - metrikama aktivnih ratova, aktivnih bitaka, ukupnih gubitaka i pomerene teritorije
  - odvojenim tabovima za aktivne i zavrsene ratove
  - pretragom po nazivu rata, nazivu strane i nazivu ucesnika
  - sortiranjem po datumu pocetka, nazivu, trajanju, broju ucesnika, broju bitaka i gubicima
  - karticama rata sa statusom, in-game datumom pocetka, trajanjem, brojem aktivnih i zavrsenih bitaka,
    zbirnim gubicima, vodecom stranom i neto teritorijalnim rezultatom
  - dugmetom "Kreiraj rat" i sirokim modalom za naziv rata, nazive strana i pocetne ucesnike
  - izborom jedne ili vise drzava i konfederacija na svakoj strani, bez mogucnosti da isti akter bude na obe strane
  - atomskim cuvanjem rata i svih pocetnih ucesnika u SQLite bazi, sa snapshot nazivima
  - jasnim loading, error i praznim stanjima
- Stranica konkretnog rata (`/simulations/:simulationId/wars/:warId`) - REQ-027:
  - zaglavljem sa statusom, in-game datumom pocetka, trajanjem u mesecima i godinama, vodecom stranom
    i kalendarskim datumom isteka hladjenja za novu bitku; interni brojevi poteza se ne prikazuju
  - akcijama dozvoljenim samo aktivnom ratu: pokretanje bitke, dodavanje ucesnika, izmena naziva i mirovni sporazum
  - tabom "Pregled" sa dve paralelne kolone strana: ucesnici, datumi ulaska i izlaska, razlog izlaska
    i gubici po svih sest kategorija naoruzanja (kolicina i poeni)
  - tabovima "Aktivne bitke" i "Zavrsene bitke" sa karticama bitke, mini prikazom linije fronta i gubicima obe strane
  - tabom "Mirovni sporazumi" sa tipom sporazuma, potpisnicima, akterima koji izlaze, rokom prekida
    vatre, uredjenim odredbama i trenutnim stanjem reparacija
  - tabom "Hronologija" sa svim dogadjajima rata od pocetka do zavrsetka
  - modalom za dodavanje novih aktera na izabranu stranu aktivnog rata
  - modalom mira u pet koraka (Osnovno, Strane, Teritorija, Odredbe, Pregled) koji razdvaja delimicni,
    sveobuhvatni i privremeni prekid vatre, zahteva potpisnika sa obe strane i na pregledu prikazuje koliko
    aktera izlazi, koje se bitke zavrsavaju ili zamrzavaju, da li se rat zavrsava i teritorijalni bilans po drzavama
  - teritorijalnim razgranicenjem mira (REQ-SW-134, REQ-SW-139):
    - teritorija saveznika koju drzi saveznik (npr. Konkordija oslobodi zemlju Lakonije) automatski se vraca savezniku;
    - "Razgranicenje razmenom" (podrazumevano): ako jedna strana drzi X km2 protivnicke zemlje, a druga Y km2,
      obe vracaju min(X, Y), a strana sa vecim zauzecem zadrzava razliku (npr. Carstvo vraca zemlju Lakonije
      koliko Konkordija vraca zemlje Carstva);
    - "Zadrzavanje osvojenog" (uti possidetis), "Povratak okupiranog" (status quo ante) ili "Rucno razgranicenje"
      (sve sporne zone krecu srafirane i rasporedjuju se rucno; potpis je moguc kad nista nije srafirano);
    - mapa "Posle sporazuma" boji svaku celiju drzavom koja ce je drzati (legenda sa bojama drzava), teritorija
      vracena savezniku je odmah u njegovoj boji, srafirano je samo nerasporedjeno, a celije koje menjaju drzaoca
      imaju isprekidan beli obris; "Sada i plan" prikazuje trenutno stanje; mapa prikazuje i gradove, a ispod je
      spisak gradova koji menjaju drzavu;
    - alati mape (REQ-SW-147): "Pomeri mapu", "Cela zona" (klik prebacuje vrati sve / zadrzi sve) i cetka
      (1, 7, 19 ili 37 celija) "vraca se" / "ostaje" / "nerasporedjeno"; cetka crta prevlacenjem, obris cetke
      prati kursor, Shift + prevlacenje pomera mapu, "Ponisti" ili Ctrl+Z vraca poslednju izmenu na mapi, a
      statusna linija opisuje zonu ispod kursora (ko drzi, cija je, koliko se vraca, ostaje i nije rasporedjeno);
    - za svaku zonu klizac udela vracanja (0-100%) i dugmad Zadrzi/Vrati/Po principu; vraca se deo najblizi
      granici zvanicne drzave, pa se linija razgranicenja pomera od granice ka dubini;
    - procena u formi racuna istim redosledom kao server: bitke koje se zatvaraju na liniji fronta, povratak
      saveznicima, zone, pa odredbe; pregled prikazuje bilans po drzavi (bitke, saveznicima, zone, odredbe, neto,
      priznato); prekid vatre ne menja granice
  - odredbama sporazuma sa jasnim parametrima i stvarnim posledicama (REQ-SW-141..146); opsta odredba bez
    parametara vise ne postoji (stari zapisi se i dalje prikazuju). Izbor je grupisan i uz svaku vrstu
    prikazuje posledicu:
    - Teritorija: korekcija teritorije, ponistavanje teritorijalnih promena rata i demilitarizovana zona
      (celije oznacene cetkom na mapi; dok traje, nova bitka ne moze ulaziti u zonu, sto prikazuje i mapa bitke);
    - Finansije: reparacija u ratama, jednokratna isplata (odmah, uz proveru budzeta platioca) i danak
      (procenat 1-50% bruto prihoda poteza platioca, svaki potez dok traje);
    - Vojska: razoruzanje (odmah uklanja procenat komada kategorije iz svih vojski drzave) i ogranicenje
      naoruzanja (kupovina iznad zadate ukupne kolicine kategorije se odbija dok traje);
    - Bezbednost: pakt o nenapadanju (dok traje, dve drzave ne mogu biti na suprotnim stranama novog rata,
      ulaska u rat ni bitke);
    - Politika: istupanje clanice iz konfederacije.
    Trajanje obaveza je 3-240 meseci u koracima od 3 meseca; svi akteri odredbe moraju biti potpisnici.
    Korekcija teritorije se zadaje "duz granice" (km2 i opciono klik na tacku granice) ili "celijama na mapi"
    (cetka prevlacenjem, Dodaj/Ukloni, Ponisti); izabrane celije moraju pripadati davaocu, biti van aktivnih
    bitaka i povezane sa primaocem, sto proveravaju i forma i server
  - tabom "Mirovni sporazumi" koji za svaki sporazum prikazuje princip, poravnate zone i dugme
    "Prikazi na mapi" sa istaknutim pripojenim, vracenim i prenetim celijama
  - atomskim izvrsavanjem sporazuma: ako jedna odredba nije moguca, nijedan deo sporazuma se ne cuva
  - wizardom za novu bitku u cetiri koraka: osnovni podaci i vodeci akteri, cilj i zaledje sa prikazom
    raspolozivih i rezervisanih km2, izbor jedinica i holding grupa obe strane, pa pregled pre potvrde
  - podrskom za konfederaciju kao vodeceg aktera bitke i za gradjanski rat protiv sopstvene clanice
    (npr. SFRJ protiv Slovenije): posto konfederacija nema sopstvenu teritoriju, u prvom koraku wizarda
    bira se njena clanica kao teritorijalni nosilac cilja ili zaledja, a clanica koja ratuje protiv
    svoje konfederacije je oznacena kao nedostupna
  - vracanjem korisnika na tacan korak wizarda kada server vrati konflikt (hladjenje, rezervacija, zakljucana jedinica)
- Stranica konkretne bitke (`/simulations/:simulationId/wars/:warId/battles/:battleId`) - REQ-028, REQ-029:
  - karticama Pregled, Jedinice, Krugovi i Gubici; Pregled objedinjuje front, sazetke strana i odnos snaga,
    detaljne tabele su u Jedinicama, a zavrsetak je izdvojen blok sa potvrdom; navigacija podrzava tastaturu
  - zaglavljem sa statusom, in-game datumom pocetka, brojem odigranih krugova, ciljanom teritorijom,
    zaledjem i trenutnim frontom; datumi krugova se takodje prikazuju bez internih brojeva poteza
  - horizontalnom skalom fronta od negativnog zaledja do pozitivne ciljane teritorije, sa oznacenim tackama
    0, napadackim pragom od 50 posto i oba krajnja cilja, uz jasnu razliku privremene i konacno prenete teritorije
  - panelom "Odnos snaga" u kartici Pregled (REQ-SW-091): za kopno, vazduh i prodor na frontu prikazuje
    efektivne fondove obe strane, sirove ATK/DEF, prenete poene, traku udela u bojama strana, presudu ko
    nadjacava i koliko puta, kao i procenu pomeranja fronta u sledecem krugu; zavrsena bitka prikazuje
    odnos iz poslednjeg kruga. Vazdusni fond je steta nanesena protivnickim avionima/helikopterima: ako ih
    protivnik nema, avioni strane ceo ATK usmeravaju na kopno ("avioni na kopno: ATK x"), a presuda to
    objasnjava umesto "samo druga strana ima snage u vazduhu"
  - uslovnim akcijama za zavrsetak bitke na zahtev napadaca ili odbrane, sa prikazanim tacnim neispunjenim uslovom
    kada je akcija blokirana i aplikacionom potvrdom pre trajnog prenosa teritorije
  - paralelnim prikazom snaga obe strane: ucesnici, sazet spisak naziva angazovanih jedinica bez detalja
    njihovog naoruzanja ili gubitaka, kategorijski ATK/DEF/HELTH zbirovi i izracunati AIR i GROUND fondovi
  - akcijom za slanje pojacanja koja nudi samo nezakljucane jedinice odgovarajuce strane: stablo (i u koraku
    izbora snaga pri kreiranju bitke) prikazuje samo dostupne jedinice i holdinge, bez zauzetih i praznih; nedostupan
    holding ostaje samo kao nadredjeni red ako ispod njega ima dostupnih jedinica
  - akcijom "Povuci jedinice" za svaku stranu aktivne bitke: modal nudi samo njena aktivna angazovanja,
    podrzava izbor vise jedinica, prikazuje preostalo naoruzanje i poene i upozorava kada povlacenje
    poslednjih operativnih snaga zavrsava bitku i ponistava teritorijalni dobitak povucene strane
  - trajnim prikazom dobrovoljno povucenih jedinica medju oslobodjenim angazovanjima, bez brisanja
    njihovog istorijskog snapshot-a ili ranije pretrpljenih gubitaka
  - tabom "Krugovi" sa zbirnim fondovima, potrosenim poenima, relativnom nadmoci i pomerajem fronta,
    bez prikaza pojedinacnog redosleda unistenja
  - tabom "Gubici" koji prikazuje samo jednu tabelu izgubljenih kolicina po svih sest kategorija,
    sa odvojenim kolonama za napadacku i odbrambenu stranu
  - bez posebne sekcije ili taba sa pravilima borbenog obracuna
  - potpuno read-only prikazom zavrsene bitke
  - detaljan audit konkretnog obracuna bitke 12 dostupan je u
    [`Docs/reports/battle_12_bitka_za_kasarne.md`](Docs/reports/battle_12_bitka_za_kasarne.md)
- Borbeni model bitaka (REQ-028, REQ-029):
  - jedan borbeni krug svake aktivne bitke izvrsava se pri sledecem potezu, pre budzetskih i degradacionih mutacija
  - oba fonda obe strane racunaju se iz istog pocetnog snapshot-a, pa je medjusobno unistenje u istom krugu moguce
  - rebalans `battle-v2`/`battle-v3`/`battle-v4` (REQ-SW-097): fond stete `A*A/(A+4*D)`, bez platoa od 20%; svaki DEF bod moze pomoci
  - avioni (`battle-v5`) salju u AIR deo ATK jednak udelu HELTH-a protivnickih aviona i helikoptera u HELTH-u
    svih njegovih ciljeva, ostatak na kopno (jedan protivnicki helikopter vise ne odvlaci pola ATK); bez
    protivnicke avijacije sav ATK ide na kopno; stari krugovi `battle-v2..v4` cuvaju podelu pola/pola
  - PVO ATK ide samo u AIR protiv aviona/helikoptera; AIR ne pogadja tenkove ni PVO, a GROUND moze unistiti PVO
  - utvrdjenje 1.15 odnosi se samo na kopneni DEF strane na sopstvenoj teritoriji, prema trenutnom frontu
  - AIR i GROUND dele limit `max(35% ukupnog HELTH, najmanji HELTH)` po ostvarivom pritisku, bez fiksne prednosti AIR
  - ako pocetni limit blokira sve mete, dozvoljen je jedan cilj koji fond moze platiti; izuzetak se belezi
  - srazmerni gubici (`battle-v4`, REQ-SW-106): svaki stack ima izlozenost `W = kolicina x HELTH x (Qmax / Q)`;
    sledeci cilj je stack sa najmanjim `(izgubljeni HELTH + HELTH/2) / W`, pa slabija oprema i dalje gubi veci udeo,
    ali elitno naoruzanje takodje strada i jeftine jedinice vise nisu stit koji upija sve gubitke;
    iste performanse raspodeljuju gubitke proporcionalno kolicini, bez zavisnosti od grupisanja
  - faktor srece (`battle-v4`, REQ-SW-107): AIR i GROUND fond svake strane mnozi se faktorom iz trouglaste raspodele
    u opsegu `[0.85, 1.15]` (krajnosti su retke); seed `battle-<id>-round-<n>` daje isti rezultat u predlogu i
    izvrsenju kruga; nominalni fondovi i faktori se cuvaju u balance snapshot-u i prikazuju u tabu "Krugovi"
  - kopnena vatra i dalje placa helikopter dvostrukim HELTH-om
  - **tacka 8 analize nije implementirana**: prenos ostaje na strani bitke po AIR/GROUND domenu,
    ogranicen cenom najtezeg legalnog cilja; nema ostecenja po sredstvu niti resetovanja starog prenosa
  - prodor `PUSH=min(GROUND,M)`, gde je M zbir kvaliteta prezivelih tenkova i oklopnih vozila;
    iznad praga prednosti 5%, pomeraj (tempo `battle-v4`) po tromesecnom krugu je
    `round(min(0.31 * M * min(1, abs(prednost)/0.5), 0.25 * dubina operacije))` km2
    (M je nepodeljen indeks `ATK + 0.8 DEF + 0.3 HELTH`, tj. 3 x poeni; 0.31 km2 po jedinici cuva tempo battle-v3);
    pun tempo je pri prednosti 2:1, a dubina je cilj za napadaca i zaledje za odbranu
  - cilj i zaledje ogranicavaju front i najveci pomeraj po krugu, ne povecavaju tempo istih snaga;
    bez tenkova/oklopnih vozila nema osvajanja
  - unistena ili potpuno povucena strana gubi neodrzivi teritorijalni dobitak; eksplicitna GM korekcija
    fronta pri odobravanju kruga ostaje moguca i evidentirana
  - nova pravila vaze od sledeceg obracuna, bez rekalkulacije starih bitaka ili upisa u postojecu bazu;
    verzija pravila je deo tokena predloga i snapshot-a kruga
  - bitka se automatski zavrsava na celoj ciljanoj teritoriji, celom zaledju ili kada strana ostane bez naoruzanja
  - rat se automatski zavrsava kada strana ostane potpuno bez naoruzanja u svim svojim vojskama
  - angazovana jedinica je ekskluzivno rezervisana za jednu aktivnu bitku, ali ostaje logisticki i
    organizaciono aktivna: dozvoljeni su kupovina, premestanje i transfer naoruzanja u jedinicu ili iz nje,
    modernizacija, povlacenje naoruzanja iz upotrebe, dodavanje podgrupa, preimenovanje i premestanje cvora
    unutar iste vojske; detalji aktivne bitke i naredni borbeni krug koriste trenutno zivo stanje
  - brisanje angazovane jedinice/njenog pretka, konverzija pretka ili holdinga u jedinicu, transfer cele angazovane
    grupe u drugu vojsku i brisanje angazovane vojske ili drzave ostaju blokirani dok se jedinica ne povuce iz bitke
  - angazovana jedinica moze se pretvoriti u holding (REQ-SW-132): uz bar jednu novu jedinicu; borbu u istoj bitci
    nastavljaju sve nove jedinice tog holdinga, a prvobitno angazovanje se zatvara ("Pretvorena u holding")
  - UN kontingent (REQ-SW-089, REQ-SW-127): UN nije ucesnik rata, ali jedinice UN vojski mogu se poslati u bitku
    (pri kreiranju ili kao pojacanje) samo na stranu rata za koju vazi usvojena rezolucija o mandatu UN vojske;
    bez mandata UN snage se ne nude, a detalj rata na kartici strane prikazuje rezoluciju mandata; u jednoj bitci UN podrzava samo jednu
    stranu, UN jedinice su oznacene u wizardu i detalju bitke, a njihovi gubici se racunaju strani
    koju podrzavaju i prikazuju zasebno u detalju rata
- Stranica konkretne vojske (`/simulations/:simulationId/armies/:armyId`) - REQ-013:
  - refaktorisan komandni centar: kompaktna komandna traka, org-chart cele vojske i naoruzanje izabranog cvora ispod dijagrama (sve preko cele sirine)
  - komandna traka prikazuje naziv vojske, drzavu vlasnika i metrike (poeni, ukupno naoruzanja, holding grupe, jedinice, default grupa) uz akcije vojske
  - akcija "Obrisi vojsku" potpuno je sakrivena dok vojska ima makar jedan stack naoruzanja; kada vojska ostane bez naoruzanja, akcija postaje vidljiva i nakon potvrde uklanja kompletnu vojsku i sve njene prazne grupe, uz nezavisnu backend proveru istog pravila
  - org-chart dijagram prikazuje celu organizaciju: koren "cela vojska" i kartice grupa/jedinica povezane linijama hijerarhije
  - nazivi cvorova tipa jedinica i holding grupa prikazuju se velikim slovima u karticama, breadcrumb putanji, detaljima, lokacijama naoruzanja i svim modalima bez promene izvorno unetog naziva; nazivi vojski ostaju nepromenjeni
  - kartica cvora prikazuje naziv, tip, ukupnu i direktnu kolicinu naoruzanja i poene, a na hover kartice se za svaku od 6 kategorija prikazuje "ima / planirano"
    (planirano = ima + nepredate serije otvorenih ugovora vojske, raspodeljene po jedinicama kao pri isporuci;
    kategorija u kojoj je nesto naruceno je istaknuta, isto vazi i za karticu "Cela vojska")
  - dijagram je u povrsini fiksne visine i pomera se prevlacenjem misa (drzi levi klik i vuci levo/desno/gore/dole)
  - kartica holding grupe ili jedinice moze se prevuci na drugu holding grupu radi vizuelnog premestanja celog cvora sa podstablom; spustanje na "Cela vojska" premesta cvor na korenski nivo
  - tokom prevlacenja posebno su oznaceni izvor, dozvoljene mete i aktivna meta; jedinice, sopstveno podstablo i trenutni roditelj ne prihvataju spustanje
  - prevlacenje kartice premesta cvor, dok prevlacenje prazne povrsine i dalje pomera dijagram
  - svaka kartica sazima ili siri svoje podredjene cvorove, uz akcije "Rasiri sve" i "Skupi sve"
  - pretraga strukture oznacava pogodjene cvorove i automatski siri njihove nadredjene cvorove
  - kreiranje novih grupa/jedinica, izmena naziva i promjena holding grupe kojoj pripadaju
  - brisanje grupe/jedinice uz pravila validacije (holding bez podgrupa, jedinica bez naoruzanja); dugme je onemoguceno uz objasnjenje razloga
  - panel naoruzanja izabranog cvora prikazuje breadcrumb putanju, statistiku cvora (ukupno, direktno, poeni, broj direktnih podcvorova) i akcije nad cvorom
  - naoruzanje je grupisano po kategorijama koje se mogu sazeti, sa zbirnom kolicinom, poenima i brojem tipova po kategoriji
  - tabela tipova naoruzanja ima sortiranje po kolonama, sticky zaglavlje, desno poravnate brojeve, indikator udela kolicine i brze filtere po kategoriji
  - u jednom trenutku je prikazano naoruzanje samo jednog cvora (izbor cvora u dijagramu)
  - red naoruzanja prikazuje kolicinu, ATK/DEF/HELTH, poene po jedinici i ukupne poene po tipu u posmatranom cvoru (poeni su zaokruzeni na ceo broj)
  - u svakom redu prikazuje se i godina kupovine (ako nije dostupna: "N/A") i nivo modernizacije (MOD 0-3)
  - za holding i korenski cvor, isti tip naoruzanja iz vise jedinica prikazuje se kao jedan objedinjeni red sa zbirnom kolicinom
  - i u cvoru tipa jedinica stackovi sa identicnim nazivom, karakteristikama, godinom kupovine i nivoom modernizacije prikazuju se kao jedan objedinjeni red
  - u prikazu se stackovi istog naziva, kategorije i nivoa modernizacije objedinjuju ako se svaka ATK/DEF/HELTH vrednost razlikuje najvise za 5, a godina kupovine je ista ili unutar +/-1; backend zadrzava strozi identitet kanonizovan na 8 decimala, ukljucujuci rezultate degradacije, i pri inicijalizaciji popravlja samo stvarne fizicke duplikate
  - akcije Prebaci/U drugu vojsku/Modernizuj/Povuci su dostupne i na tim objedinjenim redovima (primenjuju se na sve izvorne stackove)
  - akcija "Povuci / prodaj" (REQ-SW-152..153) nudi: povlacenje bez naknade, prodaju trecoj strani van igre po fiksnih
    80% trzisne cene po komadu, ili prodaju drugoj drzavi po dogovorenih 80-110% trzisne cene (bira se vojska i grupa kupca,
    komadi prelaze kupcu sa svim karakteristikama); trzisna cena je cena marketa za trenutne ATK/DEF/HELTH steka;
    prodaja se odbija za naoruzanje u aktivnoj bitci, pod UN embargom na trgovinu oruzjem, bez budzeta kupca,
    uz UN zabranu kupovine kategorije kupcu ili preko ogranicenja naoruzanja iz mirovnog sporazuma; UN vojske samo povlace
  - svaki cvor ima akciju za promenu tipa: jedinica se moze pretvoriti u holding grupu, a holding grupa u jedinicu
  - pri pretvaranju jedinice u holding grupu otvara se modal u kome se definisu nove jedinice ispod tog cvora i rasporedjuje celokupno naoruzanje izvorne jedinice u njih (uz akciju "Ravnomerno rasporedi" i prikaz nerasporedjene kolicine); ako izvorna jedinica nema naoruzanje, moze se potvrditi i bez novih jedinica
  - pri pretvaranju holding grupe u jedinicu, celo naoruzanje iz podstabla se upija u tu jedinicu, a svi podcvorovi se brisu (modal prikazuje posledice pre potvrde)
  - nabavka naoruzanja iskljucivo ugovorom sa jednom od sedam AI kompanija ("Naruci naoruzanje"): modal prikazuje
    kartice kompanijskih ponuda sa istaknutim **poenima po komadu i ATK/DEF/HP**, pa cijenama sa stanja i
    iz proizvodnje, zalihom i rokom. Dostupni su pretraga po modelu/kompaniji i sortiranje po poenima.
    Sazetak racuna poene trazene kolicine po specifikaciji modela istom formulom kao vojska, a statistike
    ostaju vidljive i tokom pregovora. Zeljeni uslovi ugovora otvaraju se po potrebi. Modal trazi ponudu
    i u istom prozoru vodi pregovor i potpis; roba ulazi u vojsku kada se njen deo plati i preda
  - jedinica koja prima naoruzanje bira se tek posle potpisa ugovora: zahtev za ponudu sadrzi samo vojsku, a odmah posle
    potpisa isti prozor prikazuje korak "Rasporedi naoruzanje" (jedinica ili holding, uz raspodelu po jedinicama);
    podrazumevano je izabran cvor iz kog je nabavka pokrenuta, a na nivou cele vojske "Rezerva"
  - "Rasporedi kasnije" zatvara prozor; ugovor u panelu "Nabavke vojske" nosi oznaku "Ceka raspored" i dugme
    "Rasporedi u jedinice". Roba sa stanja se ne predaje dok raspored ne bude izabran; ako ga nema do obracuna
    poteza, isporuka ide u Rezervu bez penala firmi. I na marketu se raspored bira ispod potvrde potpisa
  - placanje ide iz budzeta drzave kojoj vojska pripada, po ratama ugovora; UN vojska kupuje istim ugovorom i placa iz UN trezora
    (UN nije medju drzavama kupcima na marketu i kompanije mu ne salju proaktivne ponude); UN je za svaku firmu
    kupac najsigurnije klase A (uslovi A: osnovni avans, do 4 rate, rok do 12 poteza)
  - modal prikazuje raspoloziv budzet drzave, okvirnu vrednost i preostali novac; konacnu cenu daje ponuda kompanije
  - panel **"Nabavke vojske"** je jedino mjesto za pracenje i korekciju ugovora vojske:
    - sazetak (aktivni ugovori, komada u isporuci, preostale rate, dospelo neplaceno) i kalendar rata za 8 poteza
    - filter aktivne / zavrsene i otkazane; red prikazuje ugovor, proizvod, tip, kompaniju, preostalo, sledecu isporuku i ratu
    - "Upravljaj" otvara red sa novcem (placeno firmi / predato / placeno a nepredato / vraceno), serijama i ratama i akcijama:
      uplata sledece ili svih rata, aneks (pomak 1-4 poteza) i otkaz ostatka (firma vraca placeno a nepredato, predato ostaje kupcu)
    - svaka uplata drzave (avans pri potpisu, rata, ranija uplata) odmah je na racunu firme i firma je koristi kako zeli;
      koliko se placa na startu, a koliko kasnije, odredjuju uslovi dogovoreni u pregovoru (udeo avansa, rate po serijama)
    - firma avans vrednuje kroz plan novca ugovora: za svaki paket trazi najmanji avans uz koji moze finansirati
      proizvodnju (slobodan novac + kreditni prostor), trosak finansiranja ulazi u ocjenu posla, a popust/doplata za
      avans prati stvarnu ustedu (0,5%/potez sopstveni novac, 2%/potez kredit, najvise +-8%); avans je siguran novac,
      ostatak se mnozi verovatnocom placanja; prenizak avans u kontraponudi odbija se uz navedeni minimum
    - ako ugovor raskine zbog neplacanja kupca, firma od placenog a nepredatog zadrzava iznos do troska vec proizvedenog
    - proizvodnja se deli u najvise 4 ravnomerne serije koje se predaju cim su gotove
    - serije posle kreditnog roka klase kupca ne traze 100% unaprijed, vec avans koji pokriva njihov trosak proizvodnje;
      odbijena kontraponuda navodi stvarni razlog (kreditni rok ili novac firme) i najmanji avans
    - ocjena kupca raste od svake uplate na vrijeme (pri potpisu, rata, ranija uplata); otkaz placenog ugovora je ne kvari;
      javni rizik kupca racuna se iz njegovih neplacenih rata, a ne iz odnosa budzeta i prihoda
    - roba sa stanja se u ocjeni posla vrednuje po marzi (cijena - trosak), kao i proizvodnja
    - prognoza traznje racuna ugovor kao kolicinu po potezu od potpisa do poslednje serije
    - uprava firme stvarno pokrece razvoj nove verzije ili porodice kada proizvod zastari; istrazivanje se finansira
      samo kada donosi korist (tehnologija nije vec daleko ispred proizvoda), a ulazak u novu kategoriju je ostvarljiv
      za firmu sa dovoljno novca i manjom odbojnoscu prema riziku
    - jedan razvojni projekat po proizvodu; stari model se gasi tek kada naslednik prodje probnu seriju,
      a probna serija se radi odmah posle ugovora i iz istog novca
    - proizvod je "rasprodat" samo kada nova narudzbina zatekne praznu zalihu; nova linija u kategoriji
      se ne narucuje dok prethodna jos nije izgradjena
    - rokovi se prikazuju kao datum i udaljenost, npr. "04/1971 (za 2 poteza)"
  - izbor cilja kupovine jasno razdvaja holding grupe od jedinica i zadrzava dubinu cvora u hijerarhiji
  - ako je u rasporedu posle potpisa izabran holding, uz svaku jedinicu prikazuju se postojeca kolicina izabrane kategorije i poeni, a raspodela podrzava sablone ravnomerno, sve na nulu, izjednaci stanje i dodaj divizijama sa manje poena; rucna korekcija ostaje dostupna
  - godina kupovine se postavlja automatski na backend-u
  - prebacivanje naoruzanja izmedju grupa iste vojske, uz jasno odvojene holding grupe i jedinice u izboru cilja
  - za holding cilj se uz svaku jedinicu prikazuje koliko naoruzanja iste kategorije vec ima i koliko poena jedinica poseduje, a raspodela podrzava sablone: ravnomerno, sve na nulu, izjednaci postojece stanje i dodaj divizijama sa manje poena; rucna korekcija ostaje dostupna
  - jedinica koja salje naoruzanje inicijalno dobija 0 ako se nalazi unutar ciljnog holdinga, ali korisnik tu vrednost moze rucno promeniti uz obavezno poklapanje ukupnog zbira
  - klik na akciju "Prebaci" u redu konkretnog naoruzanja otvara modal za prebacivanje u drugu grupu iste vojske
  - klik na akciju "Modernizuj" u redu konkretnog naoruzanja otvara modal za modernizaciju stack-a
  - u modalu modernizacije korisnik bira naziv modernizovanog naoruzanja iz padajuce liste vec koriscenih modernizacija istog naoruzanja (npr. T-44 -> T-44 M) ili bira opciju "Novi naziv (rucni unos)"
  - polje naziva je default popunjeno poslednje koriscenom modernizacijom za taj naziv i nivo, a ako je nema onda starim nazivom; naziv se uvek moze rucno izmeniti
  - predlozi se pamte po simulaciji nakon svake modernizacije, a dodatno se izvode iz vec postojecih stackova (isto market naoruzanje na nivou modernizacije +1), pa rade i za modernizacije uradjene ranije
  - modernizacija je moguca do 3 nivoa po stack-u, svaki nivo daje +20% ATK/DEF/HELTH
  - modernizacija naplacuje razliku izvedene vrednosti posle i pre poboljsanja po jedinici i skida se sa budzeta drzave vlasnika vojske
  - podrzana je delimicna modernizacija kolicine iz stack-a (stack se po potrebi razdvaja)
  - modernizovana kolicina se uvek spaja sa postojecim stackom identicnih karakteristika u istoj grupi, pa se ne stvaraju dupli redovi istog naoruzanja
  - prebacivanje naoruzanja u drugu vojsku kroz akciju "U drugu vojsku" u redu konkretnog naoruzanja
    - u modalu se bira ciljna vojska (prikazuju se sve ostale vojske simulacije sa drzavom kojoj pripadaju), zatim ciljna grupa te vojske i kolicina
    - struktura ciljne vojske se ucitava dinamicki nakon izbora vojske
    - ako je ciljna grupa holding, vazi ista pravila raspodele kao unutar vojske (podrazumevano ravnomerno po jedinicama ciljne vojske, uz rucnu korekciju)
    - naoruzanje zadrzava karakteristike, godinu kupovine i nivo modernizacije, a u ciljnoj grupi se spaja sa identicnim stackom
    - kada objedinjeni red koristi vise izvornih stackova, svi se salju jednim batch zahtevom i izvrsavaju u jednoj backend transakciji; greska vraca ceo transfer
    - transfer je besplatan i ne dira budzete drzava
  - prebacivanje cele grupe/jedinice u drugu vojsku kroz akciju "Prebaci u drugu vojsku" (u komandnoj traci i u zaglavlju detalja izabranog cvora)
    - grupa se prebacuje sa celim podstablom: svim podgrupama, holding grupama, jedinicama i njihovim naoruzanjem
    - bira se ciljna vojska i nadredjena holding grupa u njoj, ili se grupa ostavlja kao korenska grupa ciljne vojske
    - modal prikazuje sta se tacno prebacuje (broj podcvorova, holdinga, jedinica, ukupno naoruzanje i poeni)
    - ne moze se prebaciti ni default grupa "Rezerva" ni bilo koji roditelj cije podstablo sadrzi `Rezervu`, kako izvorna vojska ne bi ostala bez podrazumevanog odredista za kupovinu
    - poeni i brojevi naoruzanja se transferom automatski prenose sa izvorne na ciljnu vojsku
  - povlacenje naoruzanja iz upotrebe (delimicno ili potpuno)
  - automatsko kreiranje default grupe "Rezerva" tipa jedinica pri kreiranju svake vojske
  - backend model stackova podrzava REQ-014, REQ-017 i REQ-018
- Stranica "Vojni market" (`/simulations/:simulationId/market?state=&tab=`), market ugovora sa sedam AI kompanija:
  - traka "Kupujes za": drzava kupac, budzet, obaveze narednih 8 poteza, dospelo neplaceno, UN zabrana
  - kartica **Ponude**: proizvodi svih kompanija sa cenom sa stanja i iz proizvodnje, trzisnom korekcijom i razlogom,
    zalihom i prvim rokom; pretraga, filteri (kategorija, kompanija, samo dostupno) i sortiranje; akcija "Zatrazi ponudu"
  - **svaka kupovina je ugovor sa jednom kompanijom**, i kada je roba na stanju; tendera nema. Zahtev sadrzi kolicinu,
    vojsku i grupu kupca i opcione zelje (avans, dinamika, rok, trazeni popust). Kompanija prema zalihi i kapacitetu nudi
    do tri varijante (npr. sve odmah sa stanja, deo odmah + serije iz proizvodnje, sve kasnije), sa serijama, cenom po
    seriji i planom placanja; kontraponuda ima najvise tri kruga
  - kontraponuda trazi izmjenu **jednog** uslova (kolicina, avans, rok isporuke, popust ili dinamika "sve odjednom").
    Kompanija taj uslov postuje ako moze, uz korekciju ostalih (kasniji rok, manja kolicina, veci avans, povlacenje
    ranijeg popusta), ili odbija kontraponudu uz razlog; tada prethodna ponuda i dalje vazi. Panel pregovora
    prikazuje posljednju kontraponudu i njen ishod
  - prekratak rok ili prevelika kolicina ne odbacuju cijeli zahtjev: firma nudi dostupnu kolicinu do roka,
    punu kolicinu kasnije kada staje u plan, ili djelimicnu kolicinu iz raspolozive zalihe i kapaciteta.
    Do tri varijante cuvaju ove razlicite alternative; razlika od zahtjeva je vidljiva prije potpisa.
    Kreditni rok ogranicava rate, dok 100% unaprijed placena proizvodnja moze koristiti cijeli horizont planera.
    Zabrane kupovine i stvarni nedostatak robe, kapaciteta ili finansijske izvodljivosti i dalje vaze.
    Potpisuje se ponudjena kolicina; rucna raspodela djelimicne ponude proporcionalno se smanjuje na cijele
    komade i rasporedjuje po ugovorenim serijama.
  - upit iznad zalihe ili mogucnosti isporuke biljezi privatni signal agentu kompanije po verziji pregovora.
    Ponovljen isti kontrazahtjev ne pravi novi signal; za kupca/proizvod/potez uzima se najveci manjak.
    Poslednja 4 poteza uticu na plan dopune (25% manjka / 4, najvise jedan tekuci kapacitet ili prognoza po potezu)
    i razmatranje prosirenja ako opterecenje predje cilj. Ostaju ogranicenja novca, marze, povrata i rasta linija.
    Upiti nisu prodaja niti prihod; poslije potpisa racuna se samo neispunjeni ostatak zahtjeva.
  - kompanije drze zalihu na stanju i za modele koje niko jos nije narucio: planska traznja je najveca od
    prognoze modela, udjela traznje kategorije (narudzbine kategorije po potezu / broj ponuda) i osnovne traznje
    (jedan potez ucinka linije podijeljen modelima firme u kategoriji, za rast i zrelost). Cilj zalihe je planska
    traznja puta ciljni broj poteza zalihe agenta; kriza, marza i finansijske rezerve i dalje mogu zaustaviti dopunu.
    Po proizvodu postoji najvise jedan nezapoceti nalog za zalihu; svaki potez se preplanira sa tekucim troskom,
    a zapoceti nalozi se zavrsavaju.
  - finansije kompanija: fiksni troskovi (linije, skladiste, podrska, kamata) i dospeli dug imaju prednost pred
    proizvodnjom; kredit se povlaci samo za ugovorni rad koji linije stvarno mogu uraditi u potezu, zaliha se pravi
    samo iz sopstvenog viska novca. Kamata = 2% na pocetno stanje kredita + polovinu povlacenja u potezu. Prisilna
    otplata kredita iznad limita i penali za kasnjenje placaju se samo iz postojeceg novca (neplaceni penal se
    naplacuje kasnije, najkasnije pri predaji serije), pa racun firme ne ide u minus.
  - proizvod bez ijedne narudzbine 8 poteza (dve godine) je uspavan: prelazi u opadanje, ne pravi zalihu, placa
    nizu podrsku, a slobodna zaliha ide u likvidaciju (do ukupne donje granice cene). Kategorija u kojoj firma ima
    udeo ispod 5%, nema ugovornog rada ni projekta i svi modeli su uspavani je u zetvi: linije bez posla odmah idu u
    konzervaciju i mogu da se prodaju (30% investicije) posle 8 poteza bez posla; modeli ostaju u ponudi po
    narudzbini. Kategorije u zetvi ne trose limit kategorija ni portfolio, u njih se ne ulaze u istrazivanje, a
    otkup njihovih linija moze finansirati ulazak u novu kategoriju (ako fond i otkup pokrivaju trosak).
  - firma u krizi: dodatnih -3% cene za zalihu iznad poteza prognoze, proaktivne ponude samo sa zalihe i odmah
    prodaje konzervisanu liniju ako je visak ili kategorija u zetvi; poslednja linija kategorije sa prodajom ostaje.
  - kartica **Pregovori**: moji pregovori i proaktivne ponude kompanija (za njih se pri potpisu bira vojska)
  - potpisani ugovori se ne prate na marketu nego u panelu "Nabavke vojske" na stranici vojske
    (stari link `?tab=contracts` otvara karticu Ponude)
  - kartica **Pregled trzista**: porudzbine i rast po kategoriji, udeli kompanija, HHI, signali, najave, pouzdanost
    isporuka i javni registar isporuka
  - kartica **Statistika** (`?tab=statistics`): kretanje trzista kroz zavrsene poteze
    - presek poslednja 4 poteza po kategoriji: porudzbine, vrednost, ugovorena cena po komadu, isporuceno, ponude,
      zaliha, zaostale narudzbine, HHI i lider sa udelom
    - grafikon po kategorijama sa izborom pokazatelja (porudzbine, vrednost, cena/kom, isporuceno, otkazano, prosecna i
      najniza cena ponude, broj ponuda, zaliha, kapacitet, zaostalo, HHI) i tabelom promena
    - udeli kompanija i njihove porudzbine za izabranu kategoriju
    - porudzbine, isporuke, novac, prihodi i rashodi firmi vide se i za poteze pre ove funkcije; zaliha, cene ponuda i
      kapacitet pune se od prvog sledeceg poteza (snimak industrije na kraju poteza)
  - kartica **Arhiva**: arhivirani proizvodi kompanija i stari katalog marketa (pre kompanija)
  - kasnjenje kompanije nosi penal 1% vrednosti serije po potezu (najvise 5%); ako kupac ne plati ratu, ugovor se
    pauzira, a posle tolerancije ostatak se otkazuje
- Meni **"Kompanije"** (`/simulations/:simulationId/companies/:companyId?/:section?`):
  - **Sve kompanije**: zbirni novac, prihod i dobit industrije, broj firmi za pracenje i pregledne kartice
    sa stanjem, prihodima, dobiti, pouzdanoscu isporuka i linkom za otvaranje firme. Strategija, tehnologija,
    trzisni udjeli i globalna GM politika otvaraju se po potrebi.
  - **Statistika** (`?view=statistics`): poredjenje firmi kroz zavrsene poteze
    - uporedna tabela (novac, prihod / neto tok / ugovoreno za 4 poteza, udeo, zaliha, zaostalo, ugovori, isporuke na
      vreme); klik na zaglavlje sortira, najbolja vrednost u koloni je istaknuta
    - **Poslovanje kompanije** (izbor firme; isti panel je i u sekciji Finansije svake firme kao "Poslovanje kroz
      vreme"): novac sada i promena, ukupni prihod, rashodi i neto tok, neto/prihod, prihod poslednja 4 poteza sa
      trendom, potezi u plusu, najbolji i najslabiji potez, kredit; grafikon novca, prihoda, rashoda, neto toka i
      kredita; tabela po potezima sa rashodima po grupama (proizvodnja, linije/skladiste/podrska, kamata, razvoj,
      penali). Novac i kredit se racunaju iz knjige firme, pa istorija postoji za sve odigrane poteze
    - grafikon firmi sa izborom pokazatelja (novac, prihod, rashodi, neto tok, ugovoreno, isporuceno, udeo na trzistu,
      zaliha, vrednost zalihe, zaostalo, kapacitet, otvoreni ugovori, isporuke na vreme, kredit) i tabelom promena
    - jedna izabrana firma po kategorijama: porudzbine po potezu i udeo u kategoriji
  - po jedna kartica za svaku kompaniju sa sekcijama Pregled, Proizvodi, Proizvodnja, Ugovori, Finansije, Razvoj,
    Agent i Uredi; aktivna firma i sekcija su oznacene, a pregled radi i na uskim ekranima
  - **Proizvodi**: kartice sa pretragom po nazivu/kategoriji, cijenom, zalihom, rezervacijama, kapacitetom,
    prognozom i signalima neispunjene traznje; specifikacije, trosak, korekcije i potreba za nasljednikom
    dostupni su u dodatnim detaljima. Misija, istorija ucenja i dnevnik odluka su sklopive cjeline u sekciji Agent
  - **agent kompanije je klasicni AI**: skup parametrizovanih pravila i formula, bez jezickog modela i neuronske mreze.
    Pravila racunaju troskove, rokove, kapacitet, cene i korisnost opcija; agent bira prema misiji i parametrima firme
  - **misija nema slobodan tekst**: to su fokus kategorija, pozicije proizvoda, nagib pocetnih parametara i tezine
    ciljeva, jer pravila citaju samo te podatke
  - **ucenje je samostalna korekcija parametara prema trzistu**: svaki potez agent posmatra poslednja 4 poteza
    (prihvatanje svojih ponuda, marzu, rasprodate i neprodate proizvode, udeo, zastoje placanja) i pomera parametar
    za jedan korak gore ili dole (npr. kupci odbijaju ponude -> veca popustljivost; roba se rasprodaje -> veca ciljna
    zaliha i cena); posle promene parametar miruje 2 poteza. Nema uskih raspona: granice su samo logicke (npr. avans
    0-100%). Eksperimenti idu jedan za drugim: agent na 4 poteza pomeri polugu najslabijeg cilja, zadrzi je samo uz
    izmereno poboljsanje, a vracen korak kasnije proba u suprotnom smeru
  - sekcija **Agent**: misija u pravilima, stanje ucenja, tezine ciljeva (GM, sa pregledom najslabijeg cilja pre
    cuvanja), parametri po oblastima sa objasnjenjem i logickim granicama (GM moze postaviti vrednost), eksperimenti,
    istorija parametara i dnevnik odluka sa filterom
  - sekcija **Uredi**: identitet, intervencija novca, korekcija zalihe i rucno dodavanje proizvoda (cena iz statistika,
    samo u kategoriji u kojoj firma ima liniju); nijedna izmena nije prodaja ni prihod
  - nazivi proizvoda su stvarne oznake naoruzanja po stilu firme (istocni T-XX / BMP-X, zapadni MXXX / F-XX,
    evropski Leopard / CV90), bez izmisljenih naziva

Opsezi parametara pri rucnom dodavanju proizvoda kompaniji (cena nema nezavisan opseg):

| Kategorija | ATK | DEF | HELTH |
| --- | --- | --- | --- |
| Oklopna vozila | 10-40 | 12-50 | 16-62 |
| Artiljerija | 25-95 | 7-30 | 25-80 |
| Tenkovi | 35-110 | 45-120 | 62-180 |
| PVO | 20-85 | 35-115 | 34-84 |
| Helikopteri | 40-125 | 20-72 | 50-150 |
| Avioni | 65-210 | 30-98 | 126-261 |

- Stranica "UN" (`/simulations/:simulationId/un`) je reimplementirana i sada sadrzi:
  - plavu UN temu (REQ-SW-208): sve boje UN stranice izvode se iz CSS promenljivih u
    `frontend/src/styles/simulation-un-theme.css` (`--un-accent-rgb`, `--un-accent-deep-rgb`, `--un-tint-rgb`,
    `--un-line-rgb`, `--un-surface-rgb`, `--un-neutral-rgb` i nekoliko gotovih boja); promena palete = promena tih
    vrednosti, a globalne promenljive (`--accent`, `--success`, `--border`...) su preklopljene samo unutar `.un-page`
  - zaglavlje sa UN amblemom i karticama metrika: clanice i prag vecine, otvorena glasanja, rezolucije na snazi,
    prekrsaji i trezor; kartice koje traze paznju (otvorena glasanja, prekrsaji) su posebno istaknute
  - pet glavnih tabova (Pregled, Skupstina, Rezolucije, Nadzor, Trezor) sa kratkim opisom i oznakom broja stavki koje traze
    paznju (zahtevi za prijem, rezolucije na glasanju, clanice u prekrsaju, aktivni MMF krediti)
  - tab "Pregled" (pocetni): lista "Trazi paznju" (otvorena glasanja sa trakom glasova i clanice u prekrsaju) sa precicom
    "Glasaj" / "Nadzor" koja otvara tacan tab i celinu, stanje trezora sa poslednjim prilivima i MMF dugom, clanice kao
    oznake sa inicijalima i najnovijih 6 dogadjaja
  - poruku posle akcije koja se moze zatvoriti i nestaje pri promeni taba
  - zaglavlje svakog taba sa naslovom i segmentiranom podnavigacijom celina (sa brojem zapisa)
  - glasanje (prijem i rezolucije): slozena traka ZA / PROTIV / bez glasa sa oznakom praga vecine i porukom koliko glasova
    ZA nedostaje; listic je mreza plocica clanica sa izborom ZA / PROTIV / bez glasa
  - tab "Skupstina":
    - celine "Clanice / Prijem / Hronologija"; kada postoje zahtevi za prijem tab se otvara na "Prijem"
    - clanice kao kartice (budzet, teritorije, poeni vojski, UN taksa, ogranicenja kao oznake, istupanje i iskljucenje
      u podnozju kartice) sa pretragom i sortiranjem po nazivu, budzetu, poenima vojski ili prekrsajima
    - prijem u dve kolone: levo forma zahteva sa objasnjenjem pravila prijema, desno otvorena glasanja
    - hronologiju kao vertikalnu vremensku liniju grupisanu po godinama
    - podatke clanica: budzet, teritorije, poeni vojski, efektivna UN taksa, ogranicenja i status uskladjenosti
    - podnosenje zahteva za prijem drzave ili konfederacije (automatski prijem dok UN ima najvise 2 clanice)
    - glasacki listic na kome svaka clanica glasa jednim klikom (ZA / PROTIV / BEZ GLASA), sa mogucnoscu izmene glasa
    - zivi rezultat glasanja (ZA, PROTIV, bez glasa, prag vecine i napredak) i rucno zatvaranje glasanja
    - istupanje clanice iz UN i iskljucenje clanice (iskljucenje samo uz vazecu rezoluciju sa pravilom ciljanim na tu clanicu)
    - "Hronologiju UN" (najnovije prvo) sa prijemima, odbijanjima, istupanjima i iskljucenjima, zahtevima za prijem, predlozenim/usvojenim/odbijenim/ukinutim rezolucijama i odobrenim MMF kreditima, uz filtere Sve / Clanstvo / Rezolucije / MMF
  - tab "Rezolucije":
    - sekundarnu navigaciju "Glasanja / Novi predlog / Arhiva" sa brojem zapisa, pri cemu je istovremeno otvorena samo jedna radna celina
    - sazete redove otvorenih i zavrsenih rezolucija; mere, rezultat i glasacki listic prikazuju se tek kada se konkretna rezolucija prosiri
    - arhivu (REQ-SW-154) sa tabovima Sve / Na snazi / Zavrsene / Zamenjene i ukinute / Odbijene i brojem zapisa,
      pretragom (broj, naslov, predlagac, ciljna drzava), filterom po vrsti i redosledom; prikaz "Sve" deli rezultate
      u odeljke po statusu, a kartice imaju boju grupe, vrstu, vezu sa drugom rezolucijom i traku glasova ZA/PROTIV
    - rezolucija kao skup odredbi (REQ-SW-203): vrsta rezolucije govori samo da li je "Nova", "Izmena postojecih"
      (menja 1-5 vazecih rezolucija) ili "Ukidanje" (ukida 1-5 vazecih rezolucija, bez odredbi);
      nova rezolucija i izmena sadrze proizvoljnu kombinaciju odredbi: trajna pravila (npr. UN taksa, embargo, limiti, sankcije),
      vise mera sa parametrima (do 8) i opcioni mandat UN vojske u ratu, npr. ista rezolucija moze uvesti UN taksu,
      ekonomsku pomoc i zabranu ulaska u rat; usvajanjem izmene ili ukidanja sve navedene rezolucije prestaju da vaze
    - mandat UN vojske u ratu (REQ-SW-126) je odredba: bira se aktivan rat i strana koju UN vojske smeju da podrze;
      novi usvojeni mandat za isti rat gasi raniji
    - mere sa parametrima (REQ-SW-148..151); svaka navodi 1-20 aktivnih clanica:
      - "Obaveza ulaska u rat": aktivan rat i strana; usvajanjem clanice odmah ulaze u rat na tu stranu
        (preskacu se clanice koje su vec u ratu, na suprotnoj strani ili vezane paktom o nenapadanju)
      - "Ekonomska pomoc": iznos po drzavi i broj rata (1-40); UN trezor svaki potez isplacuje po ratu,
        a kada nema dovoljno sredstava isplata se odlaze za sledeci potez
      - "Zabrana ulaska u rat": dok je rat aktivan navedene drzave ne mogu uci u njega
      - "Embargo na trgovinu oruzjem": navedene drzave ne mogu prodavati ni kupovati naoruzanje od drugih drzava
      - "Finansijske sankcije": navedene drzave ne mogu slati ni primati transfere budzeta izmedju drzava
    - forma predloga (REQ-SW-204) ima dve kolone: levo osnovni podaci (vrsta kao tri kartice, rezolucije koje se
      menjaju/ukidaju kao lista za izbor) i odredbe, a desno stalno vidljiv pregled sa brojem odredbi, porukom sta jos
      nedostaje i dugmetom "Predlozi rezoluciju" koje je aktivno tek kada je predlog ispravan
    - odredbe se dodaju iz palete grupisane po temi (Ekonomija, Naoruzanje i trgovina, Rat i bezbednost, Obaveze clanica,
      Sankcije) i prikazuju kao kartice sa parametrima i dugmetom "Ukloni"
    - cilj po odredbi: svako pravilo (UN taksa, embargo, zabrana kategorija, limiti) vazi za sve clanice ili za izabrane
      clanice, npr. UN taksa za sve, a embargo samo za jednu drzavu; sankcije pogadjaju samo clanicu koja krsi obavezu
      koja se na nju odnosi; mere imaju svoju listu clanica, a mandat se odnosi na rat
    - MMF kredit i iskljucenje clanice traze vazecu rezoluciju sa bar jednim pravilom ciljanim na tu clanicu
    - mere koje vaze odmah: embargo na market, zabrana kupovine po kategoriji, UN taksa u procentu bruto prihoda sledeceg poteza
    - obaveze clanice: najvise poena vojske, najvise teritorija i najvise komada po kategoriji,
      gde se maksimum unosi zasebno za svaku kategoriju naoruzanja
    - pri kupovini naoruzanja modal "Kupi naoruzanje" uz svaku kategoriju prikazuje "UN limit N" ili "UN embargo";
      za izabranu kategoriju kartica pokazuje najstroziji limit, koliko drzava sada ima (zbirno u svim vojskama),
      preostalo, stanje posle kupovine i rezolucije iz kojih limit potice; kupovina preko limita je dozvoljena
      uz upozorenje da aktivira sankcije, a kategorija pod embargom ne moze da se kupi
    - sankcije koje se aktiviraju dok clanica krsi obavezu: embargo, zabrana kategorija, dodatna taksa i novcana kazna
    - citljiv pregled svih mera pre slanja predloga
    - automatski broj rezolucije (od 1000, +1 po novoj) i automatski glas ZA predlagaca
    - glasanje kroz isti listic kao i za prijem clanica, sa rucnim zatvaranjem glasanja
    - ukidanje ili izmena postojece rezolucije iskljucivo predlogom nove rezolucije, izborom ciljeva i redovnim glasanjem; direktna akcija povlacenja ne postoji
    - ciljevi se stavljaju van snage tek kada rezolucija o izmeni/ukidanju bude usvojena, uz trajnu vezu izmedju brojeva rezolucija
    - izmena sadrzi kompletan novi skup odredbi; kada bude usvojena, nova rezolucija postaje "Na snazi", a izmenjene istovremeno dobijaju status "Zamenjena" i prestaju da vaze
    - arhivu sa statusima "Na snazi", "Usvojena", "Odbijena", "Zamenjena" i "Van snage": samo usvojene nezamenjene i neukinute rezolucije sa trajnim merama imaju status "Na snazi", dok usvojena odluka o ukidanju nema aktivan status
  - tab "Nadzor":
    - sazetak u karticama (pod nadzorom, sa ogranicenjima, sa prekrsajima, ukupno prekrsaja);
      svaki prag je traka trenutno / dozvoljeno, crvena kada je prekrsen
    - filtere Sve / Sa prekrsajima / Sa ogranicenjima / Uskladjene sa brojem clanica i pretragu po nazivu;
      clanice sa najvise prekrsaja su prve
    - tablu sprovedbe koja za svaku clanicu prikazuje efektivne zabrane, zabranjene kategorije, zbirni procenat, osnovicu (bruto prihod poteza iz trenutnih teritorija, gradova i fabrika) i iznos UN takse
    - sve obaveze iz rezolucija sa trenutnom vrednoscu clanice i jasno oznacenim prekrsajima uz broj i naziv rezolucije
    - aktivnu novcanu kaznu za clanice u prekrsaju
  - tab "Trezor":
    - zbir priliva po vrsti (rucni transferi, takse, kazne) i knjigu priliva / MMF otplata sa oznakom vrste; UN vojske kao kartice
    - stalni finansijski sazetak (iste kartice metrika kao zaglavlje) sa stanjem trezora, ocekivanom taksom u sledecem potezu i brojem aktivnih MMF kredita
    - sekundarnu navigaciju "Prilivi / MMF krediti / UN vojske", tako da je samo izabrana finansijska celina prikazana
    - forme za novi transfer, MMF kredit i UN vojsku otvaraju se tek na zahtev korisnika
    - rucne transfere clanica ka UN i istoriju priliva u kojoj su rucni transfer, taksa i novcana kazna razlicito oznaceni
    - MMF mehanizam: kredit samo clanici u krizi (budzet <= 0 ili aktivna zaduzenja), obavezna vazeca rezolucija sa pravilom ciljanim na tu clanicu,
      isplata glavnice iz trezora i automatska otplata rata po potezu nazad u trezor
    - MMF kredite prikazane u responzivnim karticama sa glavnicom, preostalim dugom, ratom, kamatom i napretkom otplate
    - kreiranje UN vojski i brzi link ka detalju svake vojske
  - jedinstveno stanje trezora: trezor i budzet UN entiteta su uvek ista vrednost; SQLite trigger sinhronizuje ogledalo pri svakoj promeni budzeta, pa kupovina i modernizacija naoruzanja UN vojske trajno umanjuju trezor
  - modal kupovine i modernizacije naoruzanja za UN vojsku prikazuje raspolozivi budzet "UN trezor" (stanje trezora), ukupnu cenu i preostali iznos
  - sprovedbu rezolucija pri kupovini naoruzanja (blokada kupovine globalno ili po kategoriji za pogodjene clanice)
  - dvostepenu potvrdu u samom interfejsu za istupanje i iskljucenje clanice; ukidanje rezolucije prolazi kroz skupstinsko glasanje
- Prosiren sadrzajni kontejner (manji levi/desni prazni prostor u odnosu na prethodno stanje)
- Zaglavlje aplikacije sa samo imenom igre (blago redizajnirano)
- API endpoint za cuvanje simulacije i drzava u SQLite bazu
- API endpoint za brisanje cele simulacije sa povezanim podacima
- API endpoint za detalje simulacije po ID-u
- API endpoint za dodavanje drzave ili konfederacije u postojecu simulaciju
- API endpoint za izmenu naziva drzave, clanica konfederacije i konverziju obicne drzave u konfederaciju
- API endpoint za dodavanje vojske u postojecu simulaciju
- API endpoint za detalje konkretne vojske
- API endpoint-i za UN clanstvo, UN rezolucije, transfere ka UN, MMF kredite i kreiranje UN vojske
- CORS podrska za localhost i LAN razvojne adrese (npr. `172.16.x.x`)

## Teritorijalna mapa svijeta (REQ-031/032, REQ-SW-099..104)
Mapa je samo vizualizacija: km2 drzava ostaju osnova za prihod, UN, rangiranja i bitke.
- Jedan kontinent od heksagonalnih celija od 100 km2; velicina je zbir teritorija svih drzava, bez neutralne zemlje.
- Kreiranje simulacije ima 4 koraka: "Podaci i drzave", "Raspored drzava na mapi", "Gradovi" i "Pregled".
  U koraku rasporeda:
  - prevuci oznaku drzave i granice se odmah preracunavaju;
  - spusti oznaku na drugu drzavu da zamene mesta;
  - zakljucaj polozaj drzave (katanac);
  - izaberi sa kim drzava mora graniciti; neispunjene granice su oznacene narandzasto i isprekidanom linijom na mapi;
  - koristi "Automatski raspored", "Novi oblik kontinenta", Ponisti/Ponovi (Ctrl+Z / Ctrl+Y), zum tockicem, pomeranje i "prikazi sve";
  - biraj boju drzave; boja konfederacije daje nijanse clanicama.
- Meni simulacije ima karticu "Mapa": politicka mapa, prekidac Drzave/Konfederacije i legenda sa isticanjem.
  Teritorija promenjena u ratu je srafirana (boja drzave koja je drzi, pruge zvanicne drzave) dok je mir ili kraj rata ne priznaju.
- Stara simulacija bez mape: "Mapa" nudi "Napravi mapu" istim alatom. Pre upisa se pravi backup
  `backend/data/backups/before-map-simulation-<id>-<vreme>.sqlite`. Aktivne bitke dobijaju podrazumevani deo granice.
- Bitka u simulaciji sa mapom moguca je samo izmedju drzava koje se granice. U koraku "Teritorija" klikni na deo granice
  i podesi sirinu fronta; crveno je podrucje napada, plavo zaledje, sivo srafirano zauzeto drugim bitkama.
- Mirovni prenos teritorije ide duz zajednicke granice, a vracanje na stanje pre rata vraca bas celije koje je rat promenio.
- Saveznicka teritorija (REQ-SW-133): ako strana u bitci osvoji celije koje zvanicno pripadaju njenom savezniku (ista
  strana rata, ukljucujuci clanice konfederacija), po zavrsetku bitke te celije i njihovi km2 vracaju se savezniku.
- Pretvaranje drzave u konfederaciju (izmena drzave) prikazuje raspored clanica unutar teritorije drzave.
- Nova drzava ima 0 km2 i nije na mapi; UN nema teritoriju.
- Deterministicki engine je u `shared/map/` i koriste ga i backend i frontend (Web Worker), pa pregled uvek odgovara upisu.

## Gradovi, stanovnistvo i ekonomija (REQ-SW-109..119)
- Svaka teritorijalna drzava (obicna drzava ili clanica konfederacije) automatski dobija gradove:
  glavni grad i jos gradova prema velicini (`1 + floor(sqrt(km2 / 4000))`, najvise 12).
  Pocetni broj stanovnika drzave je `3 x km2`; glavni grad je najveci, ostali gradovi su razlicitih velicina.
  Broj stanovnika drzave je uvek zbir stanovnika njenih gradova.
- Korak "Gradovi" pri kreiranju: korisnik unosi samo imena; prazno polje dobija podrazumevano ime iz skupa imena
  (koren + nastavak, npr. Belograd, Dubovac, Lipica), jedinstveno u simulaciji i prikazano kao placeholder.
  Broj stanovnika i pocetni polozaj na mapi su automatski i prikazani na pregledu mape.
- Polozaj grada se u istom koraku menja prevlacenjem markera na mapi: grad se lepi za najblizu slobodnu celiju
  svoje drzave (ne moze u drugu drzavu niti na celiju drugog grada). Pomereni gradovi imaju oznaku "Pomeren ↺"
  (klik vraca automatski polozaj), a dugme "Vrati automatske polozaje" ponistava sva pomeranja. Izabrane celije
  se salju kao `map.cityCells`; server ih proverava istom deljenom funkcijom (`resolveCityCells`) i nevazece ignorise.
- Postojece simulacije sa mapom pri prvom otvaranju Mape ili Gradova automatski dobijaju gradove sa
  podrazumevanim imenima (imena se mogu promeniti). Simulacija bez mape dobija gradove kada se napravi mapa.
- Dok su gradovi prikazani na mapi, ime drzave se automatski pomera na najblize slobodno mesto u drzavi tako da
  ne preklapa markere gradova ni njihova imena (proracun se ponavlja pri zumu).
- Grad pripada drzavi koja zvanicno drzi njegovu celiju: kada teritorija zvanicno predje drugoj drzavi
  (mir, podela na konfederaciju), grad prelazi sa fabrikama; drzava bez glavnog grada proglasava najveci grad glavnim.
- Kartica "Mapa" prikazuje gradove (glavni grad zlatan sa prstenom, velicina po broju stanovnika, ime pri zumu);
  klik na grad otvara stranicu grada. Dugme "Sakrij gradove" iskljucuje sloj.
- Kartica "Gradovi" (`/simulations/:id/cities`, stara adresa `/economy` preusmerava ovde): jedna sortabilna
  tabela svih gradova sa pretragom i filterom po drzavi (`?state=ID`); kratak pregled sveta je u zaglavlju.
  Klik na grad otvara stranicu grada, klik na drzavu otvara stranicu drzave; gradovi sa fabrikama koje
  sledeceg poteza padaju nivo imaju oznaku "N pada nivo".
- Kartica "Fabrike" (`/simulations/:id/factories`): zbir (broj fabrika i nivoa, radnici, profit, gubitak XP po
  potezu) i sortabilna tabela svih fabrika svih drzava sa pretragom i filterom po drzavi (`?state=ID`).
  Klik na fabriku otvara njen grad, klik na drzavu stranicu drzave.
- Stranica drzave (`/simulations/:id/states/:stateId`): otvara se klikom na red u tabeli "Drzave u simulaciji"
  (dugme "✎ Uredi drzavu" u zaglavlju stranice otvara modal za izmenu i brisanje; tabela vise nema kolonu Akcije). Na vrhu je budzet, a pokazatelji su u tri kartice: Stanovnistvo
  (promena u prethodnom potezu, traka zaposlenosti, glavni grad), Ekonomija (prihod po potezu sa strukturom
  teritorija / porez / fabrike / doprinosi i BDP po stanovniku) i Industrija (fabrike, radna mesta, gubitak XP), a sadrzaj je u karticama: "Gradovi" (svi gradovi drzave), "Fabrike" (sve fabrike drzave),
  "Vojska" (zbir naoruzanja po kategorijama - komadi i poeni - i spisak vojski sa brojem komada po kategoriji)
  i "Grupno upravljanje" (isti broj poena infrastrukture svim gradovima i isti broj XP poena svim fabrikama).
  Za konfederaciju se prikazuju gradovi, fabrike i vojske clanica (i vojske same konfederacije). Grupna akcija naplacuje zbir cena jednom, atomski;
  bez dovoljno budzeta nista se ne menja. Na kartici "Gradovi" drzava sa vise gradova (ne konfederacija i ne UN)
  bira novi glavni grad iz padajuceg spiska ("Promeni glavni grad", bez troska).
- Stranica grada (`/simulations/:id/cities/:cityId`): putanja (simulacija / drzave / drzava / grad), budzet drzave u
  zaglavlju, promena imena, pokazatelji, panel infrastrukture i fabrike kao kartice (nivo, traka XP, radnici,
  profit, gubitak XP, dugme "Do nivoa L+1" i proizvoljno ulaganje XP) sa karticom za izgradnju nove fabrike.
  Posle svake akcije prikazuje se kratka potvrda. Grad koji nije glavni grad ima dugme "★ Proglasi glavnim gradom"
  (prethodni glavni grad drzave gubi oznaku).
  - Okupacija (REQ-SW-130): cim front aktivne bitke obuhvati celiju grada (isto sto prikazuje mapa), grad nestaje sa spiska branioca i prelazi
    napadacu kao okupiran ("Okupiran (drzava)"). Napadac od njega dobija samo 30% poreza i profita fabrika
    (kazna -70%), a branilac nista dok ga ne povrati. Ako je zauzet glavni grad, glavni grad branioca se automatski
    premesta na njegov najveci preostali grad. Okupiran grad ne moze biti glavni grad (`409 city_occupied`). Posle
    mirovnog sporazuma (ili kraja rata) grad postaje punopravno vlasnistvo napadaca sa punim prihodom; povraceni
    grad se braniocu vraca bez kazne, ali bez automatskog vracanja statusa glavnog grada. Ako se front povuce, grad se
    odmah vraca braniocu. Gradovi se uskladjuju posle svake runde bitaka, zavrsetka bitke i mira.
  - Infrastruktura nema gornju granicu; cena poena na nivou L je `0.1 x max(stanovnici, 1000) x (1 + L/100)` EUR
    (najvise 1000 poena po jednom ulaganju), opada 2% po potezu. Privlacnost za rodjene je `(L/100)^2`.
    Brzi izbor +1/+5/+10/+25/+50 prikazuje cenu, a pre potvrde se vidi novi nivo i ukupna cena.
  - Fabrika se ne kvari; ima XP poene iz kojih se izvodi nivo (kao level i XP u igrama). Izgradnja kosta
    `60.000 x (1 + 0.5 x broj fabrika u gradu)` EUR (60.000, 90.000, 120.000, ...; nivo 1, 0 XP). Prelaz L -> L+1
    trazi `100 x L` XP, bez gornje granice nivoa; XP poen kosta 300 EUR (najvise 100.000 XP po ulaganju).
    Svaki potez fabrika gubi 1.5% svog XP-a, pa bez ulaganja pada nivo (najmanje 1). Odrzavanje raste istim
    tempom kao kapacitet, pa svaki podignuti nivo uz pune radnike vraca oko 4.75% ulozenog po potezu, vise od
    druge fabrike u istom gradu (oko 4.17%) - isplati se podizati nivo umesto graditi mnogo fabrika nivoa 1.
    Kapacitet ne raste linearno, vec srazmerno ulaganju u nivo: `1500 + 7.5 x (XP prag nivoa)` radnika
    (1.500, 2.250, 3.750, 6.000, 9.000, 12.750, 17.250, ...), pa prelaz L -> L+1 dodaje `750 x L` radnih mesta; svaki radnik donosi
    1.5 EUR profita po potezu. Stare fabrike pri prvom
    pokretanju dobijaju XP koji odgovara njihovom dotadasnjem nivou.
  - Sve placa drzava vlasnik grada; bez dovoljno budzeta akcija se odbija i nista se ne upisuje.
  - Kartica "Nova fabrika" unapred upisuje predlog imena iz skupa imena fabrika (vrsta + naziv, npr.
    "Celicana Iskra"); ime se moze promeniti, a dugme "Predlog" vraca predlog.
  - Panel "Fabrike" (REQ-SW-155): traka sazetka (prosecan nivo, zaposleni, profit, gubitak XP, broj ugrozenih)
    i lista u kojoj je svaka fabrika jedan red (ime, nivo i XP, radnici, profit, dugme "Nivo N · cena");
    redosled je uvek redosled izgradnje, bez sortiranja. Ugrozene fabrike imaju obojenu ivicu i oznaku,
    a strelica na kraju reda otvara detalje i proizvoljno ulaganje XP. Ikonica ✎ pored imena (pri prelasku misem)
    preimenuje fabriku (Enter cuva, Esc odustaje), besplatno; ime je obavezno i jedinstveno u simulaciji.
    Nova fabrika se gradi iz reda ispod liste.
- Jedinstvena imena: u jednoj simulaciji dva grada, dve vojske (i UN vojske) ni dve fabrike ne mogu imati isto
  ime. Poredjenje ne razlikuje velika/mala slova ni visestruke razmake ("Novi Sad" = "novi  sad"). Korak
  "Gradovi" pri kreiranju oznacava ponovljena imena i ne pusta dalje; server vraca 409 za zauzeto ime grada,
  fabrike ili vojske (bez skidanja budzeta).
- Sledeci potez (posle postojecih budzetskih mutacija):
  - porez: 1 EUR po nezaposlenom i 2 EUR po zaposlenom stanovniku + profit fabrika, na stanju pre promena poteza;
    profit fabrike je srazmeran popunjenosti (90% radnika = 90% planiranog profita), a kartica fabrike prikazuje
    popunjenost i planirani profit;
  - u svakom gradu umire 0.6% stanovnika;
  - rodjeni se racunaju na nivou celog sveta (stopa 0.3%-0.9%, ponovljiva po simulaciji i potezu) i dele se na
    sve gradove srazmerno `(infrastruktura/100)^2 x (1 - 0.75 x nezaposlenost) x sqrt(stanovnici)`, bez obzira
    na drzavu (grad bez nezaposlenih privlaci 4 puta vise od grada gde su svi nezaposleni);
  - migracije unutar drzave (REQ-SW-123): iz gradova cija je nezaposlenost bar 5 p.p. iznad proseka drzave seli se
    2% nezaposlenih u gradove iste drzave ispod proseka (vise ide u vece gradove sa manjom nezaposlenoscu);
    stanovnistvo drzave se migracijom ne menja, a stranica grada i kolona "Promena (pret. potez)" u tabelama
    gradova (i na stranici drzave) ukljucuju migraciju prethodnog poteza; okupirani gradovi ne ucestvuju;
  - iseljavanje iz okupiranih gradova (REQ-SW-131): tokom rata iz okupiranog grada svaki potez odlazi 2% stanovnika
    u neokupirane gradove maticne drzave (srazmerno njihovoj velicini); ako ih nema, niko ne odlazi. Posle mira
    grad postaje punopravno vlasnistvo i iseljavanje prestaje;
  - infrastruktura opada 2%, a fabrike gube XP; istorija poteza je u `simulation_economy_turns`.
  - porez gradova i profit fabrika ulaze u bruto prihod poteza, koji je osnovica doprinosa clanica konfederaciji
    i UN takse (REQ-SW-124); obracun je u `backend/src/services/territoryIncomePolicy.js`.
- Pravila su u `shared/economy/` (plan gradova, stanovnistvo, infrastruktura, fabrike, zaposlenost), a polozaji
  gradova u `shared/map/cityPlacement.js`; iste funkcije koriste backend i frontend.

## Statistika (REQ-SW-120..121)
- Kartica "Statistika" (`/simulations/:id/statistics`) prikazuje kretanje kroz poteze na linijskim grafikonima.
  - "Drzave": izbor pokazatelja (teritorija, stanovnistvo, poeni vojske, prihod po potezu, BDP po stanovniku) i drzava; tabela sa
    trenutnom vrednoscu i promenom od prethodnog poteza i od prvog snimka; grafikon vojske drzave po kategorijama
    naoruzanja (poeni ili broj komada). Konfederacija prikazuje zbir clanica, a prihod je njen sopstveni.
  - "Prihod po potezu" zamenjuje raniji prikaz stanja budzeta: to je bruto prihod ostvaren u tom potezu
    (teritorija + porez gradova + profit fabrika; konfederacija: doprinosi clanica). Upisuje se u snimak poteza
    tokom obracuna sledeceg poteza; potezi pre ove verzije nemaju vrednost i preskacu se na grafikonu.
  - "Vojske": ukupni poeni izabranih vojski kroz vreme i grafikon jedne vojske po kategorijama.
  - Prelaz misem preko grafikona prikazuje tacne vrednosti za taj potez.
  - Prikazuju se samo zavrseni potezi: snimak se pravi na kraju poteza (pre obracuna sledeceg), a trenutni
    potez se ne vidi dok se ne zavrsi. Pre prvog sledeceg poteza statistika je prazna.
- Snimak stanja se upisuje na kraju svakog poteza (i pre obracuna, za trenutni potez); pri otvaranju statistike
  poslednja tacka se osvezava trenutnim stanjem. Postojece simulacije nemaju istoriju pre ove verzije -
  prvi snimak nastaje pri prvom otvaranju statistike ili sledecem potezu.

## Struktura repozitorijuma
- `frontend/` - React SPA (Vite)
- `backend/` - Express API + SQLite sloj
- `shared/map/` - zajednicki deterministicki engine teritorijalne mape (backend + frontend)
- `shared/economy/` - zajednicka pravila gradova, stanovnistva, infrastrukture i fabrika (backend + frontend)
- `Docs/requirements/` - high-level i softverski requirements
- `Docs/architecture/` - block, runtime i class dijagrami (PUML)
- `Automation/` - alati za dokumentaciju (AI ne menja)

## Setup
1. Pokreni setup skriptu iz root foldera:
   `./setup.sh`
2. Skripta instalira dependencies za `frontend/` i `backend/`.

## Pokretanje
1. Pokreni aplikaciju iz root foldera:
   `./start.sh`
2. `start.sh` startuje backend na `http://localhost:3001` i frontend na `http://localhost:5173`.

## Direktno pokretanje po komponenti
- Backend:
  - `cd backend`
  - `npm run dev`
- Frontend:
  - `cd frontend`
  - `npm run dev`

## Automatska migracija starenja naoruzanja (weapon-aging-v2)

Pri prvom pokretanju backenda posle ove izmene `initializeDatabase` jednokratno
(marker `weapon-aging-v2` u tabeli `armiskop_data_migrations`):

- pravi kopiju baze u `backend/data/backups/before-weapon-aging-v2-<vreme>.sqlite`
  (ako postoji naoruzanje);
- rekonstruise originalne parametre market ponuda i datum kupovine stackova iz
  starih faktora po potezu (stara pravila su gomilala godisnje procente na svaki potez);
- upisuje bazne parametre, `purchase_month`, `refit_months = 0` i trenutne performanse
  `baza x stanje`; cenu ponovo racuna trigger;
- dodatni marker `weapon-aging-v2-withdrawn` postavlja povucenim ponudama stanje sa
  datuma povlacenja.

Za vracanje stanja dovoljno je zaustaviti backend i vratiti kopiju iz `backups`.

## Jednokratna HELTH migracija i reset Bitke za Kasarne

Komanda `cd backend && npm run migrate:weapon-health` namenjena je tacno
kontrolisanoj migraciji postojece baze. Pre prve izmene pravi SQLite backup u
`backend/data/backups/`, a zatim u jednoj transakciji:

- mnozi HELTH svih army stackova i svih aktivnih/povucenih market stavki sa 2;
- vraca simulaciju 9 / rat 17 / bitku 12 na stanje pre prvog kruga;
- vraca 24 obrisana hrvatska stacka (669 primeraka) i ponovo zakljucava svih 9
  angazovanih jedinica;
- ponistava prenos 12877 km2, brise krug i gubitke te vraca front na 0;
- provjerava referencijalni integritet i upisuje idempotentni audit marker.

Skripta odbija izvrsavanje ako zateceni snapshot, teritorije ili identiteti ne
odgovaraju analiziranom stanju. Ponovno pokretanje ne duplira HELTH jos jednom.
Konkretan rezultat i backup status dokumentovani su u
[`Docs/reports/weapon_health_x2_battle12_reset.md`](Docs/reports/weapon_health_x2_battle12_reset.md).

## Ciljane backend provere
- Pravila kompanija, nabavke i ucenja parametara, teritorijalne osnovice, UN sankcijskih procenata i atomskog batch transfera: `cd backend && npm test`
- Iste komande pokrivaju i borbeni model: AIR/GROUND formule, dozvoljene ciljeve, balans gubitaka
  gubitaka, pomeranje fronta, golden fixture krugove, kompletan zivotni ciklus rata i bitke i logiku wizarda
- Integracioni testovi rata i bitke rade nad privremenom bazom preko `ARMISKOP_DB_PATH` i ne diraju `backend/data/armiskop.sqlite`

## API (inicijalni)
- `GET /api/health` - provera statusa backend-a
- `GET /api/simulations` - lista simulacija
- `GET /api/simulations/:simulationId` - detalji simulacije (drzave, vojske i arhiva starog kataloga marketa)
- `GET /api/simulations/:simulationId/next-turn/battle-preview` - predlog obracuna kruga svake aktivne bitke (bez upisa)
- `GET /api/simulations/:simulationId/economy` - stanovnistvo sveta, drzave i gradovi (nezaposlenost, procena prihoda)
- `GET /api/simulations/:simulationId/states/:stateId/economy` - drzava sa pokazateljima (i `turnIncome`, `turnIncomeBreakdown`, `gdpPerCapita`) i spiskom gradova
- `POST /api/simulations/:simulationId/states/:stateId/infrastructure` - ulaganje `{ points }` u sve gradove drzave
- `POST /api/simulations/:simulationId/states/:stateId/factories/invest` - isti broj XP poena `{ points }` svakoj fabrici drzave
- `GET /api/simulations/:simulationId/factories` - sve fabrike svih drzava sa zbirom
- `GET /api/simulations/:simulationId/statistics` - istorija drzava (teritorija, stanovnici, budzet, poeni, kategorije) i vojski (poeni, kategorije) po potezima
- `GET /api/simulations/:simulationId/cities/:cityId` - grad sa fabrikama, cenama i budzetom drzave
- `PATCH /api/simulations/:simulationId/cities/:cityId` - promena imena grada `{ name }`
- `POST /api/simulations/:simulationId/cities/:cityId/capital` - grad postaje glavni grad svoje drzave
- `POST /api/simulations/:simulationId/states/:stateId/capital` - promena glavnog grada drzave `{ cityId }`
- `POST /api/simulations/:simulationId/cities/:cityId/infrastructure` - ulaganje `{ points }`
- `POST /api/simulations/:simulationId/cities/:cityId/factories` - izgradnja fabrike `{ name? }` (bez imena:
  predlog iz skupa imena fabrika; `GET .../cities/:cityId` vraca `suggestedFactoryName`)
- `PATCH /api/simulations/:simulationId/cities/:cityId/factories/:factoryId` - preimenovanje fabrike `{ name }` (409 `factory_name_taken`)
- `POST /api/simulations/:simulationId/cities/:cityId/factories/:factoryId/invest` - ulaganje XP poena `{ points }` u fabriku
- `POST /api/simulations/:simulationId/next-turn` - izvrsavanje sledeceg poteza (odobreni obracun bitaka, budzet,
  degradacija i datum); kada postoje bitke za obradu, telo mora sadrzati `battleRounds`:

```json
{
  "battleRounds": [
    {
      "battleId": 12,
      "snapshotToken": "9f1c20ab",
      "frontPositionAfter": 25,
      "attackerLosses": [{ "stackId": 301, "lostQuantity": 1 }],
      "defenderLosses": [{ "stackId": 402, "lostQuantity": 3 }]
    }
  ]
}
```

  Bez odobrenja API vraca 409 `battle_round_approval_required`; ako se stanje bitke promenilo posle
  predloga vraca 409 `battle_round_stale`, a nevalidna korekcija 400 bez ikakve promene.
- `GET /api/simulations/:simulationId/map` - mapa simulacije (`map` je `null` ako ne postoji), drzave sa bojama i podrucja aktivnih bitaka
- `POST /api/simulations/:simulationId/map` - "Napravi mapu" za postojecu simulaciju: `{ seed, anchors, colors }`; pravi backup baze, 409 `map_exists` ako mapa vec postoji
- `POST /api/simulations` prima opciono `map: { seed, anchors }` i `color` po drzavi/clanici; bitka u simulaciji sa mapom zahteva
  `mapPlacement: { x, y, widthFactor }` (greske `battle_map_placement_required`, `battle_states_not_bordering`, `battle_border_reserved`)
- `GET /api/simulations/:simulationId/wars` - pregled ratova, metrika i aktera dostupnih za novi rat
- `POST /api/simulations/:simulationId/wars` - atomsko kreiranje rata i pocetnih ucesnika na obe strane
- `GET /api/simulations/:simulationId/wars/:warId` - detalj rata: strane, bitke, sporazumi, hronologija i raspolozive snage
- `PATCH /api/simulations/:simulationId/wars/:warId` - izmena naziva rata i citljivih naziva strana
- `POST /api/simulations/:simulationId/wars/:warId/participants` - dodavanje novih aktera na izabranu stranu aktivnog rata
- `POST /api/simulations/:simulationId/wars/:warId/peace-agreements` - delimicni/sveobuhvatni mir ili prekid vatre sa tipizovanim odredbama
- `POST /api/simulations/:simulationId/wars/:warId/battles` - kreiranje bitke sa rezervacijom teritorije i angazovanjem jedinica
- `GET /api/simulations/:simulationId/wars/:warId/battles/:battleId` - detalj bitke: front, snage, krugovi i gubici
- `POST /api/simulations/:simulationId/wars/:warId/battles/:battleId/reinforcements` - pojacanje izabrane strane bitke
- `POST /api/simulations/:simulationId/wars/:warId/battles/:battleId/withdrawals` - povlacenje izabranih aktivno angazovanih jedinica jedne strane
- `POST /api/simulations/:simulationId/wars/:warId/battles/:battleId/conclude` - zavrsetak bitke na zahtev napadaca ili odbrane

### Mirovni sporazum i odredbe

Sva tri tipa zahtevaju `name`, `scope`, `expectedVersion` i najmanje jednog aktivnog potpisnika sa obe
strane. `partial` dodatno zahteva `exitingParticipantIds`, `comprehensive` automatski izvodi sve aktivne
ucesnike, a `ceasefire` zahteva `ceasefireDurationMonths` od 3 do 120 u koracima od 3 meseca. Dok prekid
traje, rat i aktivne bitke ostaju sacuvani, nove bitke nisu dozvoljene, a automatski borbeni krugovi su
zamrznuti.

Primer sporazuma sa teritorijalnom korekcijom i reparacijom:

```json
{
  "name": "Sporazum o trajnom miru",
  "description": "Prestanak neprijateljstava i uredjenje posledica rata.",
  "scope": "comprehensive",
  "signatoryParticipantIds": [14, 18],
  "exitingParticipantIds": [],
  "clauses": [
    {
      "type": "territory_transfer",
      "fromParticipantId": 18,
      "toParticipantId": 14,
      "toTerritorialStateId": 31,
      "amountKm2": 250
    },
    {
      "type": "territory_restoration"
    },
    {
      "type": "reparation",
      "debtorParticipantId": 18,
      "creditorParticipantId": 14,
      "totalAmount": 1200000,
      "installmentCount": 12
    },
    {
      "type": "general",
      "title": "Povratak zarobljenika",
      "description": "Razmena se sprovodi bez dodatnih uslova."
    }
  ],
  "expectedVersion": 6
}
```

Kod `territory_transfer` obicna drzava koristi sopstvenu teritoriju. Ako je davalac ili primalac
konfederacija, obavezno se salje `fromTerritorialStateId`, odnosno `toTerritorialStateId`, sa ID-em
konkretne clanice koja nosi prenos. Clanica mora pripadati konfederaciji, biti obicna drzava i ne sme
biti aktivni ucesnik suprotne strane rata. Izvrseni prenos u istoriji prikazuje i politickog potpisnika
i stvarnu drzavu-nosioca.

Odredba `territory_restoration` nema dodatna polja i moze se navesti najvise jednom. Ona atomski
ponistava neto teritorijalne promene nastale u tom ratu do potpisivanja: uzima u obzir zavrsene bitke,
ranije teritorijalne odredbe i ranija ponistavanja. Direktne korekcije iz istog novog sporazuma ne ulaze
u taj povrat. Ako neto dobitnik nema dovoljno nerezervisane teritorije, ceo sporazum se ponistava.

Za `confederation_withdrawal` koriste se `confederationParticipantId` i `memberStateId`. Konfederacija
mora biti aktivni potpisnik, clanstvo mora jos postojati, a clanica ne sme biti teritorijalni nosilac
aktivne bitke. Teritorijalne i konfederalne promene nastaju odmah; reparacije pocinju od narednog poteza.

- `POST /api/simulations` - kreiranje simulacije
- `DELETE /api/simulations/:simulationId` - brisanje simulacije i povezanih podataka
- `POST /api/simulations/:simulationId/states` - dodavanje nove drzave (obicna ili konfederacija)
- `PATCH /api/simulations/:simulationId/states/:stateId` - izmena postojece drzave ili konverzija obicne drzave u konfederaciju
- `DELETE /api/simulations/:simulationId/states/:stateId` - brisanje drzave (samo bez vojski i bez teritorije)
- `POST /api/simulations/:simulationId/state-budget-transfers` - transfer budzeta izmedju drzava (grant ili kredit)
- `POST /api/simulations/:simulationId/armies` - dodavanje nove vojske
- `GET /api/simulations/:simulationId/armies/:armyId` - detalji konkretne vojske, grupa i stackova
- `DELETE /api/simulations/:simulationId/armies/:armyId` - brisanje kompletne vojske samo kada nema naoruzanja
- `POST /api/simulations/:simulationId/armies/:armyId/groups` - kreiranje grupe/jedinice u vojsci
- `PATCH /api/simulations/:simulationId/armies/:armyId/groups/:groupId` - izmena grupe (naziv + parent holding grupa)
- `DELETE /api/simulations/:simulationId/armies/:armyId/groups/:groupId` - brisanje grupe/jedinice uz pravila validacije
- `POST /api/simulations/:simulationId/armies/:armyId/groups/:groupId/convert` - promena tipa cvora (jedinica <-> holding grupa) uz raspodelu ili upijanje naoruzanja
- `POST /api/simulations/:simulationId/armies/:armyId/groups/:groupId/transfer-to-army` - prebacivanje grupe sa celim podstablom i naoruzanjem u drugu vojsku
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/transfer` - prebacivanje stacka u drugu grupu
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/transfer-to-army` - prebacivanje stacka u grupu druge vojske
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/transfer-to-army` - atomski batch transfer vise izvornih stackova u grupu druge vojske
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/modernize` - modernizacija stacka (+20% performanse, novo ime, max nivo 3, cena je razlika vrednosti posle i pre poboljsanja po jedinici)
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/retire` - povlacenje stacka iz upotrebe
- `GET /api/simulations/:simulationId/weapon-modernization-presets` - zapamcene i izvedene veze "izvorno naoruzanje -> modernizovano naoruzanje" za simulaciju (opcioni filteri `sourceName` i `modernizationLevel`)
- `POST /api/simulations/:simulationId/market-weapons/price-preview` - procena cene iz kategorije i ATK/DEF/HELTH bez upisa i bez vracanja koeficijenata
- `GET /api/simulations/:simulationId/market/offers?stateId=` - ponude svih kompanija i kontekst kupca (budzet, obaveze, UN ogranicenja)
- `GET /api/simulations/:simulationId/market/overview` - javni pregled trzista (udeli, signali, najave, pouzdanost, registar, arhiva)
- `GET|PUT /api/simulations/:simulationId/market/policy` - globalna politika trzista (limiti cena, velicina industrije, penali, kredit, `learningEnabled`)
- `GET /api/simulations/:simulationId/negotiations?stateId=&companyId=` - pregovori
- `POST /api/simulations/:simulationId/negotiations` - zahtev za ponudu ugovora (varijante kompanije)
- `GET /api/simulations/:simulationId/negotiations/:negotiationId` - jedan pregovor
- `POST /api/simulations/:simulationId/negotiations/:negotiationId/counter` - kontraponuda `{ parameter, value }`:
  `quantity`, `advanceShare` (0-1), `deliveryByTurn`, `requestedDiscount` (0-0.2) ili `scheduleKind` (najvise tri kruga)
- `POST /api/simulations/:simulationId/negotiations/:negotiationId/sign` - potpis izabrane varijante (idempotentno)
- `POST /api/simulations/:simulationId/negotiations/:negotiationId/cancel` - odustajanje od pregovora
- `GET /api/simulations/:simulationId/contracts?stateId=&companyId=&armyId=` - ugovori sa serijama i ratama
- `GET /api/simulations/:simulationId/contracts/:contractId` - jedan ugovor
- `POST /api/simulations/:simulationId/contracts/:contractId/prepay` - ranija uplata sledece (`{}`) ili svih rata (`{ "all": true }`)
- `POST /api/simulations/:simulationId/contracts/:contractId/annex` - aneks: preostale serije i rate kasnije za `shiftTurns` (1-4)
- `POST /api/simulations/:simulationId/contracts/:contractId/cancel` - otkaz ostatka ugovora
- `POST /api/simulations/:simulationId/contracts/:contractId/allocation` - raspored potpisanog ugovora: `{ groupId, holdingDistribution? }` (samo dok ugovor ceka raspored i nijedna serija nije predata)
- `GET /api/simulations/:simulationId/companies` - pregled industrije (sedam kompanija)
- `GET /api/simulations/:simulationId/companies/:companyId` - kartica kompanije (proizvodi, linije, ugovori, finansije, parametri, istorija, eksperimenti, dnevnik)
- `PATCH /api/simulations/:simulationId/companies/:companyId` - GM: naziv i stil oznaka
- `PUT /api/simulations/:simulationId/companies/:companyId/goals` - GM: tezine ciljeva misije (`{ "goals": { "profit": 0.3, ... } }`; svaka tezina se ogranici na 0.6, pa se zbir normalizuje na 1)
- `PUT /api/simulations/:simulationId/companies/:companyId/parameters/:paramKey` - GM: vrednost parametra u logickim granicama (`expectedVersion` sprecava prepisivanje novije izmene)
- `POST /api/simulations/:simulationId/companies/:companyId/cash` - GM: uplata ili isplata novca kompaniji
- `POST /api/simulations/:simulationId/companies/:companyId/stock` - GM: korekcija slobodne zalihe proizvoda
- `POST /api/simulations/:simulationId/companies/:companyId/products` - GM: rucno dodavanje proizvoda
- `POST /api/simulations/:simulationId/un/membership-requests` - zahtev drzave ili konfederacije za prijem u UN
- `POST /api/simulations/:simulationId/un/membership-requests/:requestId/votes` - glas clanice o prijemu kandidata (`vote`: `yes`, `no` ili `none` za povlacenje glasa)
- `POST /api/simulations/:simulationId/un/membership-requests/:requestId/close` - rucno zatvaranje glasanja o prijemu po tekucem rezultatu
- `DELETE /api/simulations/:simulationId/un/members/:stateId` - prestanak clanstva (`mode`: `withdrawal` ili `expulsion`)
- `POST /api/simulations/:simulationId/un/resolutions` - kreiranje nove UN rezolucije
- `POST /api/simulations/:simulationId/un/resolutions/:resolutionId/votes` - glas clanice o UN rezoluciji (`vote`: `yes`, `no` ili `none`)
- `POST /api/simulations/:simulationId/un/resolutions/:resolutionId/close` - rucno zatvaranje glasanja o rezoluciji
- `POST /api/simulations/:simulationId/un/transfers` - transfer budzeta clanice ka UN trezoru
- `POST /api/simulations/:simulationId/un/armies` - kreiranje UN vojske
- `POST /api/simulations/:simulationId/un/imf-loans` - odobravanje MMF kredita iz UN trezora (uz usvojenu ciljanu rezoluciju)

Primer payload-a za `POST /api/simulations`:

```json
{
  "name": "Balkanski balans 2030",
  "startYear": 2030,
  "states": [
    {
      "name": "Drzava A",
      "startingBudgetEur": 120000,
      "territoryKm2": 14
    },
    {
      "name": "Drzava B",
      "startingBudgetEur": 95000,
      "territoryKm2": 11
    },
    {
      "name": "Konfederacija C",
      "type": "confederation",
      "startingBudgetEur": 200000,
      "memberStates": [
        {
          "name": "Clanica C1",
          "startingBudgetEur": 60000,
          "territoryKm2": 7,
          "contributionPercent": 12
        },
        {
          "name": "Clanica C2",
          "startingBudgetEur": 70000,
          "territoryKm2": 9,
          "contributionPercent": 15
        }
      ]
    }
  ]
}
```

Primer payload-a za `POST /api/simulations/:simulationId/wars`:

```json
{
  "name": "Severni granicni rat",
  "sideAName": "Severna koalicija",
  "sideBName": "Juzni blok",
  "sideAParticipantIds": [2, 5],
  "sideBParticipantIds": [3]
}
```

Napomena: obe strane moraju imati najmanje jednog ucesnika, isti ID se ne sme
ponoviti niti pojaviti na obe strane, a svi ucesnici moraju biti drzave ili
konfederacije iste simulacije.

Primer payload-a za `POST /api/simulations/:simulationId/wars/:warId/battles`:

```json
{
  "name": "Bitka za severni prevoj",
  "attackerParticipantId": 4,
  "defenderParticipantId": 7,
  "targetTerritory": 120,
  "backlineTerritory": 150,
  "attackerGroupIds": [31, 44],
  "defenderGroupIds": [58],
  "expectedVersion": 3
}
```

Napomena: vodeci akteri moraju biti sa suprotnih strana aktivnog rata i mogu biti obicna drzava ili
konfederacija. Ciljana teritorija ne sme biti veca od zaledja niti od raspolozive teritorije druge strane,
obe strane moraju angazovati najmanje jednu nepraznu jedinicu sa kopnenom komponentom, a ista jedinica ne
sme biti u dve aktivne bitke. Holding grupa se na backendu razvija u sve svoje potomke tipa jedinica.
`attackerGroupIds` i `defenderGroupIds` mogu sadrzati i jedinice UN vojski (UN kontingent), ali samo za
stranu rata iz vazeceg mandata UN rezolucije (inace `un_mandate_missing`) i samo za jednu stranu iste bitke.

Primer povlacenja jedinica iz aktivne bitke:

```json
{
  "side": "attacker",
  "groupIds": [31, 44],
  "expectedVersion": 5
}
```

Svaki `groupId` mora biti aktivno angazovana jedinica na poslatoj strani iste bitke. Uspesno povlacenje
ne menja njeno naoruzanje, vec oslobadja rezervaciju za druge bitke i iskljucuje jedinicu iz narednog kruga. Ako strana
posle operacije nema aktivnu jedinicu sa naoruzanjem, bitka se zavrsava razlogom `attacker_withdrawal`
ili `defender_withdrawal` i trenutni front se trajno poravnava.

Za konfederaciju se dodatno salje `attackerTerritorialStateId` ili `defenderTerritorialStateId` - ID njene
clanice koja nosi teritoriju bitke. Clanica mora pripadati toj konfederaciji i ne sme biti aktivan ucesnik
suprotne strane rata, cime je podrzan gradjanski rat konfederacije protiv sopstvene clanice. Rezervacije i
konacno poravnanje teritorije vrse se nad teritorijalnim nosiocem, dok se politicki akter, gubici i
statistike i dalje vode na konfederaciji. Obicna drzava je uvek sama svoj teritorijalni nosilac.

Konflikti statusa, hladjenja, rezervacije, verzije ili zakljucane jedinice vracaju HTTP 409 sa stabilnim
`code` poljem (npr. `battle_cooldown_active`, `target_territory_unavailable`, `unit_already_engaged`),
nevalidan unos vraca 400, a nepostojeci resurs 404.

Primer payload-a za `POST /api/simulations/:simulationId/states` (konfederacija):

```json
{
  "name": "Konfederacija Sever",
  "type": "confederation",
  "memberBudgets": [
    { "stateId": 4, "contributionPercent": 18.5 },
    { "stateId": 7, "contributionPercent": 12 }
  ]
}
```

Primer payload-a za `PATCH /api/simulations/:simulationId/states/:stateId`:

```json
{
  "name": "Konfederacija Sever - Revizija",
  "memberBudgets": [
    { "stateId": 4, "contributionPercent": 20 },
    { "stateId": 7, "contributionPercent": 15 }
  ]
}
```

Primer payload-a za `PATCH /api/simulations/:simulationId/states/:stateId` (pretvaranje obicne drzave u konfederaciju):

```json
{
  "name": "Savezna Drzava A",
  "type": "confederation",
  "conversionMembers": [
    {
      "name": "Clanica A1",
      "startingBudgetEur": 0,
      "territoryKm2": 6,
      "contributionPercent": 10
    },
    {
      "name": "Clanica A2",
      "startingBudgetEur": 0,
      "territoryKm2": 8,
      "contributionPercent": 15
    }
  ]
}
```

Napomena: kod konverzije zbir `territoryKm2` svih `conversionMembers` mora biti jednak teritoriji drzave pre konverzije.

Primer payload-a za `POST /api/simulations/:simulationId/armies`:

```json
{
  "name": "1. Kopnena brigada",
  "stateId": 4
}
```

Primer payload-a za `POST /api/simulations/:simulationId/armies/:armyId/groups`:

```json
{
  "name": "Severni korpus",
  "type": "holding",
  "parentGroupId": null
}
```

Primer payload-a za `PATCH /api/simulations/:simulationId/armies/:armyId/groups/:groupId`:

```json
{
  "name": "Severni korpus - I",
  "parentGroupId": 5
}
```

Primer payload-a za `POST /api/simulations/:simulationId/negotiations` (zahtev za ponudu ugovora):

```json
{
  "productId": 14,
  "quantity": 8,
  "stateId": 3,
  "armyId": 5,
  "groupId": 12,
  "holdingDistribution": [
    { "groupId": 21, "quantity": 3 },
    { "groupId": 22, "quantity": 5 }
  ],
  "desired": { "advanceShare": 0.3, "scheduleKind": "standard", "deliveryByTurn": 18, "requestedDiscount": 0.02 }
}
```

Napomena: `desired` je opciono; bez njega kompanija sama bira uslove. `holdingDistribution` vazi samo za holding cilj.
Napomena: odgovor je pregovor sa `variants` (do tri) i `offerVersion`. Potpis salje
`POST .../negotiations/:negotiationId/sign` sa `{ "variantId": "stock_now", "offerVersion": 1 }`
(za proaktivnu ponudu kompanije jos i `armyId` i opcioni `groupId`). Budzet i UN ogranicenja se proveravaju pri potpisu.

Primer payload-a za `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/transfer`:

```json
{
  "targetGroupId": 19,
  "quantity": 3,
  "holdingDistribution": [
    { "groupId": 21, "quantity": 1 },
    { "groupId": 22, "quantity": 2 }
  ]
}
```

Napomena: kod transfera je `holdingDistribution` takodje opcion i vazi samo za holding cilj; zbir svih stavki mora biti jednak polju `quantity`.

Primer payload-a za `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/transfer-to-army`:

```json
{
  "targetArmyId": 7,
  "targetGroupId": 34,
  "quantity": 3,
  "holdingDistribution": [
    { "groupId": 36, "quantity": 1 },
    { "groupId": 37, "quantity": 2 }
  ]
}
```

Napomena: `targetArmyId` mora biti druga vojska iste simulacije, a `targetGroupId` grupa koja pripada toj vojsci; `holdingDistribution` vazi samo kada je ciljna grupa holding i odnosi se na jedinice ciljne vojske.

Primer payload-a za atomski batch `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/transfer-to-army`:

```json
{
  "targetArmyId": 7,
  "targetGroupId": 34,
  "transfers": [
    { "stackId": 41, "quantity": 2 },
    { "stackId": 42, "quantity": 1 }
  ],
  "holdingDistribution": [
    { "groupId": 36, "quantity": 1 },
    { "groupId": 37, "quantity": 2 }
  ]
}
```

Napomena: zbir `holdingDistribution` mora biti jednak zbiru kolicina iz `transfers`; svi izvori i ciljni upisi se potvrdjuju ili ponistavaju zajedno.

Primer payload-a za `POST /api/simulations/:simulationId/armies/:armyId/groups/:groupId/transfer-to-army`:

```json
{
  "targetArmyId": 7,
  "targetParentGroupId": 30
}
```

Napomena: `targetParentGroupId` je opcion; ako je `null`, prebacena grupa postaje korenska grupa ciljne vojske. Nadredjena grupa mora biti tipa `holding` i pripadati ciljnoj vojsci, a nijedno prebaceno podstablo ne sme sadrzati default grupu "Rezerva".

Primer payload-a za `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/modernize`:

```json
{
  "name": "M-84A1 (MOD)",
  "quantity": 2
}
```

Primer payload-a za `PUT /api/simulations/:simulationId/companies/:companyId/goals`:

```json
{
  "goals": { "profit": 0.3, "growth": 0.3, "safety": 0.2, "reliability": 0.15, "innovation": 0.05 }
}
```

Primer payload-a za `PUT /api/simulations/:simulationId/market/policy`:

```json
{
  "marketLimit": 0.1,
  "penaltyRate": 0.01,
  "creditEnabled": true,
  "learningEnabled": true
}
```

Povezani HLR-ovi REQ-008/009/016/017/018/022 i izmenjeni softverski zahtevi
su `In Review`. Covek treba da pregleda implementaciju i uskladi stare
opise rucne cene u REQ-016 i naplate 30% u REQ-017 sa ovim zahtevom korisnika;
AI je u HLR fajlu menjao samo statuse.

Izvestaj o izvrsenoj rekalkulaciji i proverama: [Standardizacija cena](Docs/reports/weapon_pricing_standardization.md).

Analiza borbenih racunica i predlozi rebalansa (bez izmene pravila):
[Pregled bitaka](Docs/reports/battle_balance_review.md). Ponovljivi brojcani
primeri: `node backend/scripts/analysis/battleBalanceProbe.js` (bez aplikacije i baze).

Detalji primenjenog rebalansa i UI provera: [battle_balance_v2.md](Docs/reports/battle_balance_v2.md).
