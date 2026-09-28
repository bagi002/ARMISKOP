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
    - kada je AI market bot ukljucen, dodaje nova izdanja, balansira broj
      aktivnih stavki dinamicno prema prodaji, kvalitetu i kvalitetu po ceni,
      bez fiksnog cilja ili maksimuma po kategoriji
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
  - kartica cvora prikazuje naziv, tip, ukupnu i direktnu kolicinu naoruzanja i poene, a kolicine po 6 kategorija se prikazuju na hover kartice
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
  - kupovina naoruzanja iskljucivo sa vojnog marketa (bez rucnog unosa)
  - kupovina se podrazumevano cilja na trenutno izabrani cvor ("Kupi u: {cvor}"), a na nivou cele vojske na default grupu "Rezerva"
  - budzet za kupovinu naoruzanja je budzet drzave kojoj vojska pripada
  - pri kupovini backend automatski skida cenu kupovine sa budzeta te drzave
  - modal kupovine prikazuje raspoloziv budzet drzave, ukupnu cenu i preostali novac
  - izbor cilja kupovine jasno razdvaja holding grupe od jedinica i zadrzava dubinu cvora u hijerarhiji
  - ako je cilj kupovine holding grupa, uz svaku jedinicu prikazuju se postojeca kolicina izabrane kategorije i poeni, a raspodela podrzava sablone ravnomerno, sve na nulu, izjednaci stanje i dodaj divizijama sa manje poena; rucna korekcija ostaje dostupna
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
- Stranica "Vojni market" (`/simulations/:simulationId/market`) sa:
  - per-simulation AI market bot panelom za ukljucivanje/iskljucivanje i pregled
    poslednjeg izvrsavanja, broja dodatih/povucenih stavki i broja modela
    naucenih iz rucnih korisnickih unosa
  - AI botom koji je podrazumevano iskljucen i, kada je ukljucen, radi pri
    svakom sledecem potezu
  - buducim kataloskim i naucenim AI izdanjima ciji se konacni HELTH mnozi sa
    2, a cena racuna iz konacnih parametara
  - balansom kataloskih izdanja po tehnoloskoj epohi verzije: faktor snage je
    `0.20 + 0.70 * (godina verzije - 1950) / 80 + 0.02 * indeks verzije` plus
    profil porodice, pa noviji sistem (npr. F-16C/D Blok 30) nadjacava stariji
    (F-104S) bez obzira na broj verzija porodice
  - dugmetom "Rebalansiraj i osvezi ponudu" (samo dok je bot ukljucen): bot na
    tekuci in-game datum povlaci svoja kataloska izdanja (razlog
    "AI bot: rebalans ponude") i ponovo ih izdaje u najnovijoj dostupnoj
    verziji sa svezim rebalansiranim parametrima, spaja duplikate iste
    porodice, povlaci istorijski nedostupne porodice bez praznjenja kategorije
    i popunjava prag raznovrsnosti i dostupne cenovne nivoe; rucne i naucene stavke ostaju nepromenjene
  - izborom jeftinijih, srednjih i skupljih modela unutar svake kategorije;
    povlacenje i zamene cuvaju vec pokrivene cenovne nivoe i raznovrsnost.
    Iscrpljeni katalog moze ponovo izdati neaktivnu porodicu posle 24 meseca
  - dinamicnim povlacenjem bez fiksnog maksimalnog broja stavki: svaki artikal dobija
    relativni skor iz ravnopravno ponderisanih prodaja, kvaliteta
    (poeni `(ATK x 1.0 + DEF x 0.8 + HELTH x 0.3) / 3`) i kvaliteta po ceni u okviru svoje kategorije
  - automatskim uspostavljanjem raznovrsnosti pri prvom i svakom narednom
    izvrsavanju: kategorija dobija `ceil(sqrt(N))` jedinstvenih aktivnih tipova,
    gde je `N` broj balkanskih porodica dostupnih u tekucoj in-game godini;
    rucni tipovi ulaze u isti obracun, pa se postojeca ponuda ne duplira bez potrebe
  - istim pravilima za rucno dodate i bot-generisane stavke; bot sme povuci oba
    izvora, a istorija povucenih stavki i nauceni rucni model ostaju sacuvani
  - periodom dokazivanja od 24 in-game meseca, nakon kojeg stavka bez prodaje ili
    najslabija stavka ispod 75% najboljeg kategorijskog skora moze biti povucena;
    poslednja aktivna stavka kategorije se ne uklanja bez zamene
  - automatskim povlacenjem stavki strogo starijih od 30 in-game godina bez
    obzira na izvor i raniju prodaju, ako kategorija ima drugu aktivnu ponudu
  - redovnim razmatranjem jednog izdanja u svakom potezu (na svaka 3 in-game
    meseca), uz prioritet naucenog naslednika, porodicne nadogradnje i zatim nove
    porodice najmanje zastupljene kategorije
  - naslednikom iste porodice najranije nakon 24 in-game meseca i naprednijim
    parametrima; aktivni prethodnik ima prednost za zamenu, a svako drugo novo
    izdanje na razvijenom marketu mora istovremeno zameniti trzisno slabiju
    stavku staru najmanje 24 meseca, pa izdavanje ne gomila katalog
  - trajnim ucenjem iz svakog rucno dodatog naoruzanja u okviru konkretne
    simulacije; ponovljeni naziv osvezava nauceni model, a bot nakon najmanje
    24 in-game meseca moze objaviti njegovog verzionisanog i unapredjenog
    naslednika sa cenom iz konacnih ATK/DEF/HELTH parametara
  - modularnim regionalno-istorijskim katalogom od 112 porodica i 282 verzije
    za svih sest kategorija, fokusiranim na naoruzanje koje su balkanske drzave
    i istorijska Jugoslavija koristile, proizvodile, dobijale, kupovale ili
    ugovorile od 1950. do 2030. godine
  - regionalnim korisnicima i periodom relevantnosti uz svaku porodicu, bez
    mesanja tehnicki nepovezanih sistema u laznu porodicnu liniju
  - izborom samo porodica dostupnih u trenutnoj in-game godini, bez fallback-a
    na buduce modele; prvo pojavljivanje bira najnoviju verziju koja je vec
    regionalno dostupna u toj godini, a zatim samo narednu hronolosku verziju
  - prednoscu novijih regionalno dostupnih porodica i porodica sa vise
    balkanskih korisnika pri popunjavanju pocetne raznovrsnosti
  - prioritetom najmanje zastupljenih kategorija
  - trajnim source/family/version metapodacima bez dodatne oznake uz prikazni naziv

Istorijska osnova regionalnog kataloga oslanja se na [SIPRI bazu transfera
naoruzanja od 1950. godine](https://www.sipri.org/databases/armstransfers) i
objavljene podatke ministarstava odbrane Srbije, Hrvatske, Rumunije, Bugarske,
Albanije i Severne Makedonije. Godina verzije predstavlja najraniju regionalnu
dostupnost evidentiranu za potrebe simulacije, dok ugovorene isporuke do 2030.
ostaju nedostupne pre svoje planirane in-game godine.
  - katalogom naoruzanja u tabelarnom prikazu
  - pretragom po nazivu i kategoriji
  - dodatnim filterom po kategoriji
  - sortiranjem po svim kolonama (naziv, kategorija, ATK, DEF, HELTH, CENA, broj prodatih primeraka i datum postavljanja)
  - dugmetom "Kreiraj naoruzanje" koje otvara iskacuci prozor
  - refaktorisanim modalom sa sekcijama forme i klizacima za ATK/DEF/HELTH i neizmenjivim prikazom cene
  - automatskom backend procenom cene pri promeni ATK/DEF/HELTH ili kategorije
  - jedinstvenim obracunom cene bez rucne korekcije
  - modalnim unosom novog naoruzanja (naziv, kategorija, ATK, DEF, HELTH)
  - backend validacijom opsega parametara po kategoriji i ponovnim obracunom cene pri upisu
  - cuvanjem i prikazom datuma postavljanja i broja prodatih primeraka svake stavke na market (broj prodatih primeraka se vodi automatski kroz kupovinu)
  - izvedenom cenom po REQ-SW-092 za rucni unos i AI modele, bez ranijih cenovnih limita

Opsezi parametara pri rucnom kreiranju naoruzanja (cena nema nezavisan opseg):

| Kategorija | ATK | DEF | HELTH |
| --- | --- | --- | --- |
| Oklopna vozila | 10-40 | 12-50 | 16-62 |
| Artiljerija | 25-95 | 7-30 | 25-80 |
| Tenkovi | 35-110 | 45-120 | 62-180 |
| PVO | 20-85 | 35-115 | 34-84 |
| Helikopteri | 40-125 | 20-72 | 50-150 |
| Avioni | 65-210 | 30-98 | 126-261 |

- Stranica "UN" (`/simulations/:simulationId/un`) je reimplementirana i sada sadrzi:
  - izgled uskladjen sa ostatkom aplikacije (tamna zeleno-siva paleta, panel-card povrsine, tabele u stilu stranice drzava)
  - hero zaglavlje sa UN metrikama: clanice, prag vecine, trezor, otvorena glasanja, rezolucije na snazi i broj prekrsaja
  - cetiri taba: Skupstina, Rezolucije, Nadzor i Trezor
  - tab "Skupstina":
    - tabelu aktivnih clanica sa budzetom, teritorijama, poenima vojski, efektivnom UN taksom, ogranicenjima i statusom uskladjenosti
    - podnosenje zahteva za prijem drzave ili konfederacije (automatski prijem dok UN ima najvise 2 clanice)
    - glasacki listic na kome svaka clanica glasa jednim klikom (ZA / PROTIV / BEZ GLASA), sa mogucnoscu izmene glasa
    - zivi rezultat glasanja (ZA, PROTIV, bez glasa, prag vecine i napredak) i rucno zatvaranje glasanja
    - istupanje clanice iz UN i iskljucenje clanice (iskljucenje samo uz vazecu rezoluciju ciljanu na tu clanicu)
    - "Hronologiju UN" (najnovije prvo) sa prijemima, odbijanjima, istupanjima i iskljucenjima, zahtevima za prijem, predlozenim/usvojenim/odbijenim/ukinutim rezolucijama i odobrenim MMF kreditima, uz filtere Sve / Clanstvo / Rezolucije / MMF
  - tab "Rezolucije":
    - sekundarnu navigaciju "Glasanja / Novi predlog / Arhiva" sa brojem zapisa, pri cemu je istovremeno otvorena samo jedna radna celina
    - sazete redove otvorenih i zavrsenih rezolucija; mere, rezultat i glasacki listic prikazuju se tek kada se konkretna rezolucija prosiri
    - arhivu (REQ-SW-154) sa tabovima Sve / Na snazi / Zavrsene / Zamenjene i ukinute / Odbijene i brojem zapisa,
      pretragom (broj, naslov, predlagac, ciljna drzava), filterom po vrsti i redosledom; prikaz "Sve" deli rezultate
      u odeljke po statusu, a kartice imaju boju grupe, vrstu, vezu sa drugom rezolucijom i traku glasova ZA/PROTIV
    - bira se nova rezolucija sa trajnim merama, potpuna zamena postojece rezolucije, jednokratna rezolucija o ukidanju
      ili "Mandat UN vojske u ratu" (REQ-SW-126): bira se aktivan rat i strana koju UN vojske smeju da podrze;
      novi usvojeni mandat za drugu stranu gasi raniji, a mandat se ukida rezolucijom o ukidanju
    - mere sa parametrima (REQ-SW-148..151), grupisane pod "Rat i bezbednost"; svaka navodi 1-20 aktivnih clanica,
      a moze se samo ukinuti (ne i zameniti):
      - "Obaveza ulaska u rat": aktivan rat i strana; usvajanjem clanice odmah ulaze u rat na tu stranu
        (preskacu se clanice koje su vec u ratu, na suprotnoj strani ili vezane paktom o nenapadanju)
      - "Ekonomska pomoc": iznos po drzavi i broj rata (1-40); UN trezor svaki potez isplacuje po ratu,
        a kada nema dovoljno sredstava isplata se odlaze za sledeci potez
      - "Zabrana ulaska u rat": dok je rat aktivan navedene drzave ne mogu uci u njega
      - "Embargo na trgovinu oruzjem": navedene drzave ne mogu prodavati ni kupovati naoruzanje od drugih drzava
      - "Finansijske sankcije": navedene drzave ne mogu slati ni primati transfere budzeta izmedju drzava
    - predlog je organizovan u jasne korake: osnovni podaci, trajne mere i zavrsni pregled
    - trajna rezolucija se sastavlja od pojedinacnih mera: dodaje se samo ono sto je potrebno, jednim klikom po meri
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
    - ukidanje postojece rezolucije iskljucivo predlogom nove rezolucije, izborom cilja i redovnim glasanjem; direktna akcija povlacenja ne postoji
    - cilj se stavlja van snage tek kada rezolucija o ukidanju bude usvojena, uz trajnu vezu izmedju brojeva obe rezolucije
    - potpuna zamena sadrzi kompletan novi skup mera; kada bude usvojena, nova rezolucija postaje "Na snazi", a prethodna istovremeno dobija status "Zamenjena" i prestaje da vazi
    - arhivu sa statusima "Na snazi", "Usvojena", "Odbijena", "Zamenjena" i "Van snage": samo usvojene nezamenjene i neukinute rezolucije sa trajnim merama imaju status "Na snazi", dok usvojena odluka o ukidanju nema aktivan status
  - tab "Nadzor":
    - tablu sprovedbe koja za svaku clanicu prikazuje efektivne zabrane, zabranjene kategorije, zbirni procenat, osnovicu (bruto prihod poteza iz trenutnih teritorija, gradova i fabrika) i iznos UN takse
    - sve obaveze iz rezolucija sa trenutnom vrednoscu clanice i jasno oznacenim prekrsajima uz broj i naziv rezolucije
    - aktivnu novcanu kaznu za clanice u prekrsaju
  - tab "Trezor":
    - stalni finansijski sazetak sa stanjem trezora, ocekivanom taksom u sledecem potezu i brojem aktivnih MMF kredita
    - sekundarnu navigaciju "Prilivi / MMF krediti / UN vojske", tako da je samo izabrana finansijska celina prikazana
    - forme za novi transfer, MMF kredit i UN vojsku otvaraju se tek na zahtev korisnika
    - rucne transfere clanica ka UN i istoriju priliva u kojoj su rucni transfer, taksa i novcana kazna razlicito oznaceni
    - MMF mehanizam: kredit samo clanici u krizi (budzet <= 0 ili aktivna zaduzenja), obavezna vazeca ciljana rezolucija,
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
- Pravila AI market bota, teritorijalne osnovice, UN sankcijskih procenata i atomskog batch transfera: `cd backend && npm test`
- Iste komande pokrivaju i borbeni model: AIR/GROUND formule, dozvoljene ciljeve, balans gubitaka
  gubitaka, pomeranje fronta, golden fixture krugove, kompletan zivotni ciklus rata i bitke i logiku wizarda
- Integracioni testovi rata i bitke rade nad privremenom bazom preko `ARMISKOP_DB_PATH` i ne diraju `backend/data/armiskop.sqlite`

## API (inicijalni)
- `GET /api/health` - provera statusa backend-a
- `GET /api/simulations` - lista simulacija
- `GET /api/simulations/:simulationId` - detalji simulacije (drzave, vojske i market)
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
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks` - kupovina naoruzanja sa marketa u vojsku (uz skidanje novca sa budzeta drzave vojske)
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/transfer` - prebacivanje stacka u drugu grupu
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/transfer-to-army` - prebacivanje stacka u grupu druge vojske
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/transfer-to-army` - atomski batch transfer vise izvornih stackova u grupu druge vojske
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/modernize` - modernizacija stacka (+20% performanse, novo ime, max nivo 3, cena je razlika vrednosti posle i pre poboljsanja po jedinici)
- `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/retire` - povlacenje stacka iz upotrebe
- `GET /api/simulations/:simulationId/weapon-modernization-presets` - zapamcene i izvedene veze "izvorno naoruzanje -> modernizovano naoruzanje" za simulaciju (opcioni filteri `sourceName` i `modernizationLevel`)
- `POST /api/simulations/:simulationId/market-weapons` - dodavanje novog naoruzanja na vojni market simulacije
- `POST /api/simulations/:simulationId/market-weapons/price-preview` - procena cene iz kategorije i ATK/DEF/HELTH bez upisa i bez vracanja koeficijenata
- `PATCH /api/simulations/:simulationId/market-weapons/:marketWeaponId/withdraw` - rucno povlacenje stavke sa marketa
- `PATCH /api/simulations/:simulationId/market-bot` - ukljucivanje ili iskljucivanje AI market bota za simulaciju
- `POST /api/simulations/:simulationId/market-bot/refresh` - rucno rebalansiranje i osvezavanje aktivne ponude AI market bota (bez tela zahteva; 400 ako je bot iskljucen)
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

Primer payload-a za `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks` (kupovina sa marketa):

```json
{
  "groupId": 12,
  "marketWeaponId": 31,
  "quantity": 8,
  "holdingDistribution": [
    { "groupId": 21, "quantity": 3 },
    { "groupId": 22, "quantity": 5 }
  ]
}
```

Napomena: `purchaseYear` i izvor kupovine se ne unose rucno, vec se postavljaju automatski.
Napomena: kupovina ce biti odbijena ako drzava nema dovoljno budzeta.
Napomena: `holdingDistribution` je opciono i koristi se samo kada je ciljna grupa tipa `holding`; bez njega backend koristi podrazumevanu ravnomernu raspodelu.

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

Primer payload-a za `POST /api/simulations/:simulationId/market-weapons`:

```json
{
  "name": "M-84A",
  "category": "tanks",
  "attack": 72,
  "defense": 68,
  "health": 118,
  "price": 9800
}
```

Primer payload-a za `PATCH /api/simulations/:simulationId/market-bot`:

```json
{
  "isEnabled": true
}
```

Primer payload-a za `POST /api/simulations/:simulationId/un/membership-requests`:

```json
{
  "stateId": 4
}
```

Primer payload-a za `POST /api/simulations/:simulationId/un/resolutions`:

```json
{
  "title": "Kontrola nabavke teskog naoruzanja",
  "description": "Ogranicava se arsenal clanica i uvodi izdvajanje za UN.",
  "proposerStateId": 4,
  "resolutionType": "policy",
  "targetScope": "global",
  "targetStateId": null,
  "rules": [
    { "kind": "restriction", "type": "un_tax", "category": null, "amount": 6 },
    { "kind": "restriction", "type": "category_embargo", "category": "tanks", "amount": null },
    { "kind": "limit", "type": "army_points_limit", "category": null, "amount": 5000 },
    { "kind": "limit", "type": "category_quantity_limit", "category": "aircraft", "amount": 12 },
    { "kind": "limit", "type": "category_quantity_limit", "category": "helicopters", "amount": 20 },
    { "kind": "sanction", "type": "market_embargo", "category": null, "amount": null },
    { "kind": "sanction", "type": "budget_fine", "category": null, "amount": 2500 }
  ]
}
```

Primer predloga kojim se druga rezolucija ukida kroz redovno glasanje:

```json
{
  "title": "Ukidanje rezolucije 1004",
  "description": "Prethodne mere vise nisu potrebne.",
  "proposerStateId": 4,
  "resolutionType": "repeal",
  "repealsResolutionId": 17,
  "rules": []
}
```

`repealsResolutionId` je interni ID usvojene rezolucije koja je na snazi, a ne njen prikazni broj.
Rezolucija o ukidanju ne prima trajne mere. Ako bude usvojena, ciljna rezolucija se stavlja van snage u istoj transakciji; sama odluka ostaje `Usvojena`, ali nije aktivna.

Primer predloga mandata kojim UN vojske dobijaju dozvolu da podrze stranu B u ratu sa internim ID-jem 3:

```json
{
  "title": "Mandat za odbranu Juga",
  "description": "UN vojske podrzavaju napadnutu stranu.",
  "proposerStateId": 4,
  "resolutionType": "war_mandate",
  "warMandateWarId": 3,
  "warMandateSide": "B",
  "rules": []
}
```

Mandat je moguc samo za aktivan rat, ne prima trajne mere i vazi za sve UN vojske dok je rat aktivan.
Aktivni ratovi i vazeci mandati dolaze u UN snapshot-u kao `mandateWarOptions`, a svaka rezolucija ima polje `warMandate`.

Primer mere ekonomske pomoci (ostale mere: `war_entry` i `war_neutrality` sa `warId`/`warSide`,
`arms_trade_embargo`, `financial_sanctions`); rezolucija ima polje `measure` sa tokom isplate i ishodom:

```json
{
  "proposerStateId": 1,
  "title": "Pomoc za obnovu",
  "resolutionType": "economic_aid",
  "measure": { "stateIds": [4, 7], "amountPerState": 300000, "installmentCount": 5 },
  "rules": []
}
```

Prodaja naoruzanja: `POST /api/simulations/:simulationId/armies/:armyId/weapon-stacks/:stackId/sell`
sa `{ "buyerType": "third_party", "quantity": 2 }` ili
`{ "buyerType": "state", "quantity": 3, "factorPercent": 95, "buyerArmyId": 5, "buyerGroupId": null }`.

Primer predloga koji u celosti menja postojecu rezoluciju:

```json
{
  "title": "Nova pravila kontrole naoruzanja",
  "description": "Zamenjuje prethodne mere novim skupom pravila.",
  "proposerStateId": 4,
  "resolutionType": "replacement",
  "replacesResolutionId": 17,
  "targetScope": "global",
  "targetStateId": null,
  "rules": [
    { "kind": "restriction", "type": "un_tax", "category": null, "amount": 4 },
    { "kind": "limit", "type": "army_points_limit", "category": null, "amount": 6000 }
  ]
}
```

`replacesResolutionId` je interni ID rezolucije koja je trenutno na snazi. Mere se ne spajaju sa starim merama: payload mora sadrzati kompletan novi skup. Odbijeni predlog nema dejstvo, a usvojeni predlog u istoj transakciji aktivira novu rezoluciju i oznacava prethodnu kao `Zamenjena`.

Vrste mera (`kind`): `restriction` (vazi odmah), `limit` (obaveza clanice) i `sanction`
(aktivira se dok clanica krsi bilo koju obavezu iste rezolucije; zahteva bar jedan `limit`).
Tipovi mera (`type`): `market_embargo`, `category_embargo`, `un_tax`, `budget_fine`,
`army_points_limit`, `territory_limit` i `category_quantity_limit`.

Primer payload-a za `POST /api/simulations/:simulationId/un/imf-loans`:

```json
{
  "toStateId": 4,
  "resolutionId": 1012,
  "principalAmount": 50000,
  "interestPercent": 3,
  "installmentCount": 8
}
```

## Napomena
- Korekcija ekonomije: `REQ-SW-113` (fabrike: gubitak 1.5% XP, poskupljenje svake sledece fabrike u gradu),
  `REQ-SW-114`, novi `REQ-SW-124` (bruto prihod poteza kao osnovica doprinosa konfederaciji i UN takse),
  `REQ-SW-012` (vracen sa `Finished` na `In Review` jer se osnovica doprinosa promenila), `REQ-SW-027`,
  `REQ-SW-041`, `REQ-SW-048` i statistika `REQ-SW-120`/`REQ-SW-121` (prihod po potezu umesto budzeta) su u
  statusu `In Review`, kao i povezani `REQ-003`, `REQ-007`, `REQ-011` i `REQ-020`. Build, aplikacija i testovi
  nisu pokretani; covek treba da pokrene `cd backend && npm test`.
- Za ovu izmenu izvrsene su staticke provere sintakse i strukture. Build, aplikacija i testovi nisu
  pokretani; covek treba da pokrene ciljane backend provere iz sekcije iznad.
- `REQ-030` i povezani `REQ-SW-058`, `REQ-SW-074`, `REQ-SW-079`, `REQ-SW-080`, `REQ-SW-081` i
  `REQ-SW-082` su u statusu `In Review`; covek treba da pregleda zahteve i implementaciju prosirenog
  mirovnog sporazuma pre postavljanja statusa `Finished`.
- `REQ-009`, `REQ-028`, `REQ-SW-083` i `REQ-SW-084` su u statusu `In Review`;
  covek treba da pregleda HELTH balans, buduca AI izdanja i kontrolisani reset bitke.
- `REQ-028`, `REQ-SW-060`, `REQ-SW-085` i `REQ-SW-086` su u statusu `In Review`; covek treba da
  pregleda povlacenje i zivo logisticko/organizaciono stanje jedinica u aktivnoj bitci.
- Covek je vec postavio `REQ-SW-019`, `REQ-SW-031`, `REQ-SW-040` i `REQ-SW-045` na `Finished`; te odluke nisu menjane. `REQ-SW-029` i `REQ-SW-044` su vraceni na `In Review` jer direktno stavljanje rezolucije van snage vise ne postoji.
- `REQ-SW-029` je dodatno izmenjen zbog sekundarne navigacije, sklopivih detalja i preglednijih radnih celina tabova Rezolucije i Trezor.
- Nakon korekcija, `REQ-SW-017`, `REQ-SW-026`, `REQ-SW-027`, `REQ-SW-029`, `REQ-SW-036`, `REQ-SW-038`, `REQ-SW-039`, `REQ-SW-041`, `REQ-SW-042`, `REQ-SW-043`, `REQ-SW-044`, `REQ-SW-046`, `REQ-SW-047`, `REQ-SW-048`, `REQ-SW-049`, `REQ-SW-050`, `REQ-SW-051` i `REQ-SW-052` ostaju `In Review` dok ih covek ne pregleda i postavi na `Finished`.
- Mere postojecih rezolucija se pri prvom pokretanju backend-a automatski prevode iz starog modela
  (osnovna ogranicenja + jedan uslov + dodatna ogranicenja) u novi model pojedinacnih mera.
- Zbog jedinstvenog stanja trezora (`REQ-SW-042`), pri prvom pokretanju backend-a stanje UN trezora se poravnava prema budzetu UN entiteta, a zatim ga trigger odrzava uskladjenim pri svim promenama.


## Jedinstvene cene i modernizacija (REQ-SW-092/093)

Backend racuna cenu kao `(ATK * 120 + DEF * 90 + HELTH * 45) * KF` (utrostruceno uz ekonomiju gradova,
jer porez i fabrike donose drzavama vise novca). Pri pokretanju backend-a trigeri cena se prave iznova, a sve
sacuvane cene (market, armije, nauceni sabloni) se svode na tekucu formulu.
KF je 1 za tenkove, oklopna vozila i artiljeriju, odnosno 1.5 za avione,
helikoptere i PVO. Koeficijenti su samo u backend politici; interfejs i API
procene prikazuju rezultat. Pri starenju se prvo promene karakteristike, pa
se cena ponovo izvede iz njih. Ne postoji zaseban popust zbog starosti,
minimalna/maksimalna cena ni rucno zadavanje cene.

Modernizacija (REQ-017) povecava bazne parametre za 20% i podmladjuje stack za
4 godine (refit ne moze preci starost stacka), najvise tri nivoa. Cena po komadu
je cena baznih parametara posle poboljsanja minus cena baznih parametara pre
poboljsanja, nezavisno od trenutnog stanja; ukupna cena
je zbir po izvornim stackovima i kolicinama. Isto vazi za UN trezor.
Cene zivih stackova sada oznacavaju trenutnu vrednost, a ne istorijsku
nabavnu cenu. Prikaz zaokruzuje iznose, dok obracun cuva numericku preciznost.
Poeni predstavljaju `(ATK x 1.0 + DEF x 0.8 + HELTH x 0.3) / 3`, nezavisno od cene.

Za postojecu bazu koristi se samostalna migracija, bez pokretanja aplikacije:

```bash
cd backend
node scripts/migrateWeaponPricing.js          # pregled bez promena
npm run migrate:weapon-pricing                # backup, rekalkulacija i audit
```

Putanja baze moze se zadati kroz `ARMISKOP_DB_PATH`. Migracija obuhvata
aktivne i povucene market stavke, zive army stackove i naucene sablone,
osvezava kesirane poene i kategorijske statistike, proverava integritet i
cuva marker `weapon-derived-pricing-v1`. Ponovno izvrsavanje je bez izmene.
Backup se cuva u `backend/data/backups/` uz podrazumevanu bazu. Borbeni
parametri, kolicine, budzeti, datumi i istorija bitaka ostaju sacuvani.
Za drugu postojecu bazu migraciju izvrsiti pre koriscenja novog backenda.
Posle promene koda covek ponovo pokrece backend/frontend uobicajenim skriptama.

Provere bez builda ili pokretanja aplikacije:

```bash
cd backend
node --test test/weaponPricingPolicy.test.js test/weaponPricingIntegration.test.js
```

Povezani HLR-ovi REQ-008/009/016/017/018/022 i izmenjeni softverski zahtevi
su `In Review`. Covek treba da pregleda implementaciju i uskladi stare
opise rucne cene u REQ-016 i naplate 30% u REQ-017 sa ovim zahtevom korisnika;
AI je u HLR fajlu menjao samo statuse.

Izvestaj o izvrsenoj rekalkulaciji i proverama: [Standardizacija cena](Docs/reports/weapon_pricing_standardization.md).

Samostalno osvezavanje postojece ponude AI bota (bez pokretanja aplikacije):
iz `backend/` pokrenuti `node scripts/migrateMarketBotRebalance.js` za pregled,
a `npm run migrate:market-bot-rebalance` za primenu na simulacije sa ukljucenim
botom. `ARMISKOP_DB_PATH` bira drugu bazu. Skripta pravi SQLite backup u
`backend/data/backups/`, cuva arhivirane parametre i prodaju, proverava ostale
tabele i integritet i primenjuje promenu samo jednom. Za kasnija osvezavanja
koristi se dugme u market panelu. Detalji i ceo rebalansirani katalog:
[izvestaj](Docs/reports/market_bot_rebalance.md).

Analiza borbenih racunica i predlozi rebalansa (bez izmene pravila):
[Pregled bitaka](Docs/reports/battle_balance_review.md). Ponovljivi brojcani
primeri: `node backend/scripts/analysis/battleBalanceProbe.js` (bez aplikacije i baze).

Detalji primenjenog rebalansa i UI provera: [battle_balance_v2.md](Docs/reports/battle_balance_v2.md).
