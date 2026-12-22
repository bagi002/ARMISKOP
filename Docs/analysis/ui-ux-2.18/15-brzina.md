# Brzina: učitavanje i obrada poteza

Tiketi: [#924](https://github.com/bagi002/ARMISKOP/issues/924), [#925](https://github.com/bagi002/ARMISKOP/issues/925), [#904](https://github.com/bagi002/ARMISKOP/issues/904), [#923](https://github.com/bagi002/ARMISKOP/issues/923)

## Izmjereno na verziji 2.18.0

Produkcijski build, kopije baze, isti računar:

| Mjera | Vrijednost |
| --- | --- |
| Učitavanje ekrana | oko 0,5–0,7 s |
| Zahtjevi pri otvaranju Središta | 16 GET za 8 različitih adresa |
| `GET /simulations/:id` na Središtu | 4 puta |
| `GET .../chronicle/editions/latest` na Središtu | 5 puta |
| JavaScript | jedan fajl, 2,25 MB |
| Obrada poteza 27 | oko 7 s |
| Obrada poteza 211 | oko 22 s |

Vremena poteza su iz dvije različite partije i po jednog mjerenja. Pokazuju red veličine, a prije popravke treba ih ponoviti.

## Dupli zahtjevi

1. U sloju `frontend/src/api` dijeliti GET zahtjev koji je u toku, po adresi i mjestu igrača.
2. Ukloniti ga čim se završi. Ovo nije keš i ne može vratiti zastario podatak poslije odgovora.
3. Posljednje izdanje Hronike držati na jednom mjestu za Središte i automatsko otvaranje.
4. Mjeriti na buildu, ne u razvojnom režimu, jer `React.StrictMode` tamo namjerno ponavlja učitavanje.

## Podjela koda

Prvi kandidati za odvojeno učitavanje: Editor mapa, UN, Statistika, Kompanije, `/dev/ui`. Poslije nove verzije stari dio koda može nestati sa servera. Zato greška učitavanja nudi „Učitaj ponovo“, a ne prazan ekran.

## Tok obrade

| Igrač vidi | Faze na serveru |
| --- | --- |
| Obračun svijeta | osnovni obračun |
| Kompanije i nabavka | tenderi, sjednica uprave |
| Vlade | premijeri, ministri, budžeti |
| Vojska | odbrana, generali |
| Diplomatija | ponude, mir, ujedinjenja |
| Hronika | izdanje |

Tačan redoslijed je u `aiTurnPhasesService.js`. Ako se grupe na serveru prepliću, prikaz ne smije ići unazad: tada treba manje, širih koraka.

## Trajanje poteza

```bash
ARMISKOP_TURN_TIMING=1 ARMISKOP_DB_PATH=/putanja/do/kopije.sqlite PORT=3901 node backend/src/server.js
```

Mjeri se samo na kopiji baze. Za svaku fazu zapisati broj poteza, srednje vrijeme i broj upita, pa popravljati od najskuplje. Poslije svake izmjene uporediti stanje baze sa rezultatom prije nje.
