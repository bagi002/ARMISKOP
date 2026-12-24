# Editor mapa: popis alata, prečica i koraka

Prilog za [#882](https://github.com/bagi002/ARMISKOP/issues/882). Popis je napravljen prije prelaska na Komandni sto i služi kao lista za provjeru: sve sa njega postoji i u novom prikazu (REQ-SW-1461).

![Korak Raspored](slike/882-editor-raspored.webp)

![Korak Scenario](slike/882-editor-scenario.webp)

## Okvir

| Dio | Podaci i radnje |
| --- | --- |
| Gornja traka | putanja „Scenariji / Editor mapa“, ime mape, „Zasnovano na…“, status čuvanja, Sačuvaj, Sačuvaj kao novu, Izađi |
| Poruka čuvanja | prepreka sa radnjom koja vodi na korak ili polje, greška servera, uspjeh, Zatvori |
| Koraci | sedam koraka u tri grupe; zaključani dok države nisu ispravne, sa razlogom |
| Svojstva mape | ime, opis, predložena početna godina, broj država, teritorija, broj gradova, spremnost za čuvanje |
| Izlaz | potvrda kad ima nesačuvanih izmjena, i za Nazad pregledača i za zatvaranje kartice |

## Prečice

| Prečica | Radnja |
| --- | --- |
| Ctrl+S | čuva mapu iz bilo kojeg koraka |
| Esc | zatvara dijalog, pa napušta polje, pa izlazi iz editora |
| Strelice, Home, End | pomjeraju fokus po koracima; Enter ili razmak otvara korak |
| Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z | poništava i ponavlja izmjenu u Rasporedu i Dekoru |
| Shift + prevlačenje | pomjera mapu dok je izabrana četka ili alat |
| Točkić miša | zumira mapu |

## Koraci

| Korak | Alati i podaci | Mjesto u novom prikazu |
| --- | --- | --- |
| 1. Države | naziv, tip, početni budžet, teritorija, članice konfederacije (naziv, budžet, teritorija, doprinos), brisanje, automatski novi red | tabela svih država, obrazac izabrane desno |
| 2. Raspored, generator | prevlačenje i zamjena država, automatski raspored, novi oblik kontinenta, boje, željene granice, zaključavanje, poništi i ponovi, prelazak na četku | karta u sredini, države desno |
| 2. Raspored, četka | dodijeli državi, dodaj kopno, napravi more; veličina 1, 7, 19 i 37; teritorija četke, poništi i ponovi, vrati generator | karta u sredini, alati desno |
| 3. Gradovi | imena, prevlačenje grada, vraćanje položaja (jedan ili svi), dodavanje i uklanjanje grada | karta u sredini, gradovi desno |
| 4. Dekor | novi izgled, poništi, ponovi, podrazumijevano, osam parametara, sedam alata, veličina četke i jezera, ime i brisanje rijeke | karta u sredini, alati desno |
| 5. Nacionalnosti | katalog (boja, naziv, dodavanje, uklanjanje, popuna gdje nedostaje), titularna po državi, stanovništvo i rođeni po gradu, istorijski broj stanovnika | izbor države lijevo, izabrana država u sredini, katalog desno |
| 6. Scenario | vojske (način, ime, udio budžeta), doprinosi članica, ciljevi i raspored po godinama, promjena imena i boje | izbor države lijevo, njene postavke u dvije ploče |
| 7. Pregled | ime, početak, površina, broj država i gradova, željene granice, karta, legenda | karta u sredini, brojke i legenda desno |

U koracima 1, 5 i 6 izabrana država ostaje ista pri prelasku na drugi korak. U koracima 5 i 6 država može da se izabere i klikom na malu kartu.
