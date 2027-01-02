# Korisnicke prijave → GitHub Issues

**Tiketi su GitHub Issues.** MD fajlovi ovdje vise nisu sistem za rad.

- Tracker: https://github.com/bagi002/ARMISKOP/issues
- Agent / contribution guide: [`CONTRIBUTING.md`](../../CONTRIBUTING.md), [`AGENTS.md`](../../AGENTS.md)
- In-game: Esc → Podrska → backend kreira Issue (`POST /api/feedback`)
- Lokalni board (lista Issues + legacy MD): http://localhost:3001/feedback-board/

## Folderi (legacy)

| Folder | Stanje |
| --- | --- |
| `open/` | Ne koristi se za nove prijave. Ostaje prazan / gitkeep. |
| `in-progress/` | Legacy. |
| `closed/` | Historijska arhiva starih MD tiketa. |
| `migrated/` | Mapa MD → Issue (`issue-map.json`) nakon migracije. |

## Migracija

```bash
node backend/scripts/migrateFeedbackToGithubIssues.js --dry-run
node backend/scripts/migrateFeedbackToGithubIssues.js
```

Skripta cita open MD sa lokalnih feature grana, preskace fajlove koji su vec u `closed/` na tim granama, i upisuje mapu u `migrated/issue-map.json`.

## Way of working (kratko)

1. Issue na GitHubu (iz igre ili rucno) sa **type** Task|Bug|Feature i **priority** Urgent|High|Medium|Small.
2. Grana sa `dev`, jedan commit po Issue-u, PR u `dev`.
3. CI zeleno; covek merge-uje; Issue se zatvara preko `Fixes #N`.
4. Suggestion i nejasan scope — komentar na Issue, ceka coveka.

Type/priority na migrirane tikete: `node backend/scripts/applyMigratedIssueMeta.js`

<!-- FEEDBACK-BOARD:START -->
## Status tabla

Ažurira se automatski pri novoj prijavi i pri premještanju tiketa. Stanja: `open` → `in-progress` → `closed`.

### Open (2)

| Fajl | Tip | Naslov | Stranica |
| --- | --- | --- | --- |
| [`2027-01-02_14-38-34-295_bug_konzola-uz-bug.md`](./open/2027-01-02_14-38-34-295_bug_konzola-uz-bug.md) | bug | Konzola uz bug | `/simulations/1/armies/2` |
| [`2027-01-02_14-35-05-772_bug_konzola-uz-bug.md`](./open/2027-01-02_14-35-05-772_bug_konzola-uz-bug.md) | bug | Konzola uz bug | `/simulations/1/armies/2` |
| [`2026-12-13_13-23-21-316_bug_rumunija-spotala-clanica-sfrj.md`](./open/2026-12-13_13-23-21-316_bug_rumunija-spotala-clanica-sfrj.md) | bug | Rumunija spotala clanica SFRJ | `/simulations/253/map` |

### In progress (0)

_Nema prijava._

### Closed (70)

| Fajl | Tip | Naslov | Stranica |
| --- | --- | --- | --- |
| [`2026-11-27_20-02-42-403_improvement_ministar-odbrane-gradi-vazduhoplovne-baze-samo-u.md`](./closed/2026-11-27_20-02-42-403_improvement_ministar-odbrane-gradi-vazduhoplovne-baze-samo-u.md) | improvement | Ministar odbrane gradi vazduhoplovne baze samo u ratu | `/simulations/253/map` |
| [`2026-11-27_20-02-42-390_improvement_izvjestaj-generala-povlacenje-zastarjelog-naoruz.md`](./closed/2026-11-27_20-02-42-390_improvement_izvjestaj-generala-povlacenje-zastarjelog-naoruz.md) | improvement | Izvjestaj generala Povlacenje zastarjelog naoruzanja je uvijek prazan | `/simulations/253/armies` |
| [`2026-11-27_20-02-42-376_improvement_general-ponavlja-kupovinu-koju-nikad-ne-moze-pla.md`](./closed/2026-11-27_20-02-42-376_improvement_general-ponavlja-kupovinu-koju-nikad-ne-moze-pla.md) | improvement | General ponavlja kupovinu koju nikad ne moze platiti | `/simulations/253/armies` |
| [`2026-11-27_20-02-42-362_bug_savezni-ministar-prosvjete-nikad-ne-skupi-novac-.md`](./closed/2026-11-27_20-02-42-362_bug_savezni-ministar-prosvjete-nikad-ne-skupi-novac-.md) | bug | Savezni ministar prosvjete nikad ne skupi novac za univerzitet u Sarajevu | `/simulations/253/states/1155?tab=government` |
| [`2026-11-27_20-02-42-343_bug_republike-bez-inzenjera-ostaju-bez-premijera-i-s.md`](./closed/2026-11-27_20-02-42-343_bug_republike-bez-inzenjera-ostaju-bez-premijera-i-s.md) | bug | Republike bez inzenjera ostaju bez premijera i svih ministara | `/simulations/253/states/1156?tab=government` |
| [`2026-11-27_20-02-42-309_bug_ai-premijer-procjenjuje-rat-protiv-republike-bez.md`](./closed/2026-11-27_20-02-42-309_bug_ai-premijer-procjenjuje-rat-protiv-republike-bez.md) | bug | AI premijer procjenjuje rat protiv republike bez snage federacije | `/simulations/253/states/1166?tab=relations` |
| [`2026-11-27_19-20-03-353_bug_zasto-ai-genral-ne-grupise.md`](./closed/2026-11-27_19-20-03-353_bug_zasto-ai-genral-ne-grupise.md) | bug | Zasto AI genral ne grupise | `/simulations/253/map` |
| [`2026-11-27_19-02-23-938_bug_nekativnost-drzava-u-un.md`](./closed/2026-11-27_19-02-23-938_bug_nekativnost-drzava-u-un.md) | bug | Nekativnost drzava u UN | `/simulations/253/un` |
| [`2026-11-27_18-53-29-166_bug_necu-poseban-zibornik.md`](./closed/2026-11-27_18-53-29-166_bug_necu-poseban-zibornik.md) | bug | necu poseban zibornik | `/simulations/253/statistics?tab=states` |
| [`2026-11-27_18-44-47-936_improvement_cuvanje.md`](./closed/2026-11-27_18-44-47-936_improvement_cuvanje.md) | improvement | CUvanje | `/simulations/253/statistics?tab=states` |
| [`2026-11-27_18-16-24-406_bug_ai-neutravnotezensto.md`](./closed/2026-11-27_18-16-24-406_bug_ai-neutravnotezensto.md) | bug | AI neutravnotezensto | `/simulations/253/states/1155?tab=relations&panel=confederation&view=budgets` |
| [`2026-11-27_18-15-00-212_improvement_mogucnost-cuvanja.md`](./closed/2026-11-27_18-15-00-212_improvement_mogucnost-cuvanja.md) | improvement | Mogucnost cuvanja | `/simulations/253/statistics?tab=states` |
| [`2026-11-27_17-59-09-801_bug_ulaganja-konfederacije.md`](./closed/2026-11-27_17-59-09-801_bug_ulaganja-konfederacije.md) | bug | ulaganja konfederacije | `/simulations/253/states/1155?tab=relations&panel=confederation&view=budgets` |
| [`2026-11-27_15-22-31-573_bug_smanjenje-praga.md`](./closed/2026-11-27_15-22-31-573_bug_smanjenje-praga.md) | bug | smanjenje praga | `/simulations/245/states/1118?tab=uprising` |
| [`2026-11-27_15-19-44-781_bug_osnovana-ustanicka-vlada.md`](./closed/2026-11-27_15-19-44-781_bug_osnovana-ustanicka-vlada.md) | bug | osnovana ustanicka vlada | `/simulations/245/states/1118?tab=relations` |
| [`2026-11-27_15-18-10-817_improvement_odnosi.md`](./closed/2026-11-27_15-18-10-817_improvement_odnosi.md) | improvement | Odnosi | `/simulations/245/states/1061?tab=relations&panel=kin` |
| [`2026-11-23_21-55-00-000_bug_ujedinjenje-igrac-preuzima-host.md`](./closed/2026-11-23_21-55-00-000_bug_ujedinjenje-igrac-preuzima-host.md) | bug | Ujedinjenje - igrac ne preuzima AI domacina | `/simulations (ujedinjenje RS ↔ Srbija)` |
| [`2026-11-23_19-58-04-243_bug_narudzbe-nemoguce.md`](./closed/2026-11-23_19-58-04-243_bug_narudzbe-nemoguce.md) | bug | NArudzbe nemoguce | `/simulations/245/armies/255` |
| [`2026-11-23_19-18-37-475_bug_bih-konfederacija-buzet.md`](./closed/2026-11-23_19-18-37-475_bug_bih-konfederacija-buzet.md) | bug | BiH konfederacija - buzet | `/simulations/245/statistics?tab=states` |
| [`2026-11-22_22-50-58-704_bug_lazno-prihvatanje.md`](./closed/2026-11-22_22-50-58-704_bug_lazno-prihvatanje.md) | bug | Lazno prihvatanje | `/simulations/245/states/1059?tab=relations&panel=confederation` |
| [`2026-11-22_22-43-20-397_bug_elitni-status.md`](./closed/2026-11-22_22-43-20-397_bug_elitni-status.md) | bug | ELitni status | `/simulations/245/armies/255?view=structure&node=1119` |
| [`2026-11-22_22-36-03-918_improvement_snafga-clanice.md`](./closed/2026-11-22_22-36-03-918_improvement_snafga-clanice.md) | improvement | Snafga clanice | `/simulations/245/states/1059?tab=relations&panel=confederation` |
| [`2026-11-22_22-31-05-249_bug_mijesto-opreme.md`](./closed/2026-11-22_22-31-05-249_bug_mijesto-opreme.md) | bug | Mijesto opreme | `/simulations/245/armies/255?view=procurement` |
| [`2026-11-22_22-16-55-918_improvement_obavestenje.md`](./closed/2026-11-22_22-16-55-918_improvement_obavestenje.md) | improvement | Obavestenje | `/simulations/245/states/1059?tab=relations&with=1061` |
| [`2026-11-22_21-59-32-245_bug_ai-odnsoi-clanice.md`](./closed/2026-11-22_21-59-32-245_bug_ai-odnsoi-clanice.md) | bug | Ai odnsoi clanice | `/simulations/245/states/1059?tab=relations&panel=confederation` |
| [`2026-11-22_21-48-28-318_improvement_nudjenje-kredita.md`](./closed/2026-11-22_21-48-28-318_improvement_nudjenje-kredita.md) | improvement | NUdjenje kredita | `/simulations/245` |
| [`2026-11-22_21-43-42-118_bug_prikaz.md`](./closed/2026-11-22_21-43-42-118_bug_prikaz.md) | bug | Prikaz | `/simulations/245/states/1059?tab=relations&with=1058&panel=confederation` |
| [`2026-11-22_20-26-07-367_bug_detaljna-anlaiza.md`](./closed/2026-11-22_20-26-07-367_bug_detaljna-anlaiza.md) | bug | Detaljna anlaiza | `/simulations/245` |
| [`2026-11-22_20-14-01-760_improvement_prilikom-obrad-epoteza.md`](./closed/2026-11-22_20-14-01-760_improvement_prilikom-obrad-epoteza.md) | improvement | Prilikom obrad epoteza | `/simulations/245` |
| [`2026-11-22_20-05-00-856_bug_kasni-hronika.md`](./closed/2026-11-22_20-05-00-856_bug_kasni-hronika.md) | bug | Kasni hronika | `/simulations/245` |
| [`2026-11-22_19-57-46-120_improvement_preglednost.md`](./closed/2026-11-22_19-57-46-120_improvement_preglednost.md) | bug | Preglednost | `/simulations/245/states/1059?tab=relations` |
| [`2026-11-22_19-55-40-384_bug_nakon-predloga-konfederaciji.md`](./closed/2026-11-22_19-55-40-384_bug_nakon-predloga-konfederaciji.md) | bug | Nakon predloga konfederaciji | `/simulations/245` |
| [`2026-11-22_19-50-41-927_bug_akcije-proslog-poteza.md`](./closed/2026-11-22_19-50-41-927_bug_akcije-proslog-poteza.md) | bug | AKcije proslog poteza | `/simulations/245/states/1059?tab=economy` |
| [`2026-11-22_19-49-07-919_bug_pregled-troskova-konfdederacije.md`](./closed/2026-11-22_19-49-07-919_bug_pregled-troskova-konfdederacije.md) | bug | Pregled troskova konfdederacije | `/simulations/245/states/1058?tab=economy&view=flow` |
| [`2026-11-22_19-43-03-449_bug_nisam-pitan-za-predlog-uslova-ka-konfederaciji.md`](./closed/2026-11-22_19-43-03-449_bug_nisam-pitan-za-predlog-uslova-ka-konfederaciji.md) | bug | Nisam pitan za predlog uslova ka konfederaciji | `/simulations/245/states/1059?tab=relations` |
| [`2026-11-22_19-42-36-183_improvement_stranica-odnsoi-je-nepregledna.md`](./closed/2026-11-22_19-42-36-183_improvement_stranica-odnsoi-je-nepregledna.md) | improvement | Stranica odnsoi je nepregledna | `/simulations/245/states/1059?tab=relations` |
| [`2026-11-22_19-40-25-148_bug_troskovi.md`](./closed/2026-11-22_19-40-25-148_bug_troskovi.md) | bug | Troskovi | `/simulations/245/states/1058?tab=economy` |
| [`2026-11-22_19-20-18-729_improvement_nepreglednsot-stranice-odnsoi.md`](./closed/2026-11-22_19-20-18-729_improvement_nepreglednsot-stranice-odnsoi.md) | improvement | Nepreglednsot stranice odnsoi | `/simulations/245/states/1059?tab=relations` |
| [`2026-11-22_19-19-27-467_bug_vlada-u-egzzilu.md`](./closed/2026-11-22_19-19-27-467_bug_vlada-u-egzzilu.md) | bug | Vlada u egzzilu | `/simulations/245/states/1059?tab=relations` |
| [`2026-11-22_19-13-59-437_improvement_za-moju-konfederaciju.md`](./closed/2026-11-22_19-13-59-437_improvement_za-moju-konfederaciju.md) | improvement | Za moju konfederaciju | `/simulations/245/states/1058` |
| [`2026-11-22_19-09-33-291_bug_broj-odluka-na-cekanju.md`](./closed/2026-11-22_19-09-33-291_bug_broj-odluka-na-cekanju.md) | bug | Broj odluka na cekanju | `/simulations/245` |
| [`2026-11-22_18-28-21-830_bug_pismo.md`](./closed/2026-11-22_18-28-21-830_bug_pismo.md) | bug | Pismo | `/simulations/245` |
| [`2026-11-22_18-27-36-480_bug_odluke-na-cekanju.md`](./closed/2026-11-22_18-27-36-480_bug_odluke-na-cekanju.md) | bug | Odluke na cekanju | `/simulations/245` |
| [`2026-11-22_18-21-46-907_bug_arhiva-novine-aksne.md`](./closed/2026-11-22_18-21-46-907_bug_arhiva-novine-aksne.md) | bug | ARHIVA novine aksne | `/simulations/245/chronicle` |
| [`2026-11-22_18-02-35-424_improvement_obaveze-ka-konfederaciji.md`](./closed/2026-11-22_18-02-35-424_improvement_obaveze-ka-konfederaciji.md) | improvement | Obaveze ka Konfederaciji | `/simulations/245/states/1059?tab=relations` |
| [`2026-11-21_21-20-24-868_suggestion_glavni-predlog.md`](./closed/2026-11-21_21-20-24-868_suggestion_glavni-predlog.md) | suggestion | GLavni predlog | `/simulations/238/armies/252?view=procurement&node=989` |
| [`2026-11-21_21-19-02-355_bug_prikaz.md`](./closed/2026-11-21_21-19-02-355_bug_prikaz.md) | bug | Prikaz | `/simulations/238/armies/252?view=procurement&node=989` |
| [`2026-11-21_21-18-26-486_suggestion_naoruzanje-kada-se-kupi.md`](./closed/2026-11-21_21-18-26-486_suggestion_naoruzanje-kada-se-kupi.md) | suggestion | Naoruzanje kada se kupi | `/simulations/238/armies/252?view=procurement&node=989` |
| [`2026-11-21_21-09-34-435_improvement_uticaj-na-zahteve.md`](./closed/2026-11-21_21-09-34-435_improvement_uticaj-na-zahteve.md) | improvement | Uticaj na zahteve | `/simulations/238/states/1020?tab=relations` |
| [`2026-11-21_21-08-28-160_improvement_odnosi-konfederacija.md`](./closed/2026-11-21_21-08-28-160_improvement_odnosi-konfederacija.md) | improvement | Odnosi konfederacija | `/simulations/238/states/1020?tab=relations` |
| [`2026-11-21_21-07-57-259_suggestion_mogucnost-iskoriscavanja-celokupnog-budzeta.md`](./closed/2026-11-21_21-07-57-259_suggestion_mogucnost-iskoriscavanja-celokupnog-budzeta.md) | suggestion | Mogucnost iskoriscavanja celokupnog budzeta | `/simulations/238/cities/572?tab=factories` |
| [`2026-11-21_20-59-33-353_bug_klikom-na-bnilo-kojui-pod-karticu-u-strnaici-voj.md`](./closed/2026-11-21_20-59-33-353_bug_klikom-na-bnilo-kojui-pod-karticu-u-strnaici-voj.md) | bug | Klikom na bnilo kojui -pod karticu u strnaici vojske | `/simulations/238/armies/252` |
| [`2026-11-21_20-50-08-290_improvement_preimenovanje.md`](./closed/2026-11-21_20-50-08-290_improvement_preimenovanje.md) | improvement | Preimenovanje | `/simulations/238/states/1020?tab=armies` |
| [`2026-11-21_20-49-29-697_bug_nemogu-nsita-kjliknut.md`](./closed/2026-11-21_20-49-29-697_bug_nemogu-nsita-kjliknut.md) | bug | nemogu nsita kjliknut | `/simulations/238/armies/252` |
| [`2026-11-21_20-46-10-230_improvement_oznke-na-krtici-grada.md`](./closed/2026-11-21_20-46-10-230_improvement_oznke-na-krtici-grada.md) | improvement | oznke na krtici grada | `/simulations/238/states/1020?tab=cities&city=554` |
| [`2026-11-21_20-43-44-808_improvement_preglednost.md`](./closed/2026-11-21_20-43-44-808_improvement_preglednost.md) | improvement | Preglednost | `/simulations/238/states/1020?tab=armies` |
| [`2026-11-21_20-41-58-576_improvement_provjera.md`](./closed/2026-11-21_20-41-58-576_improvement_provjera.md) | improvement | Provjera | `/simulations/238/states/1020` |
| [`2026-11-21_20-27-33-798_improvement_budzet-ai-clanica.md`](./closed/2026-11-21_20-27-33-798_improvement_budzet-ai-clanica.md) | improvement | Budzet AI clanica | `/simulations/238/states/1021` |
| [`2026-11-21_20-22-54-798_improvement_iskacuce-poruke.md`](./closed/2026-11-21_20-22-54-798_improvement_iskacuce-poruke.md) | improvement | Iskacuce poruke | `/simulations/238/cities/572?tab=universities` |
| [`2026-11-21_20-17-48-348_bug_nema-agradova.md`](./closed/2026-11-21_20-17-48-348_bug_nema-agradova.md) | bug | Nema agradova | `/simulations/238/cities?mine=1` |
| [`2026-11-21_20-15-05-568_bug_izgradanja-gfrada.md`](./closed/2026-11-21_20-15-05-568_bug_izgradanja-gfrada.md) | bug | Izgradanja gfrada | `/simulations/238/states/1020?tab=cities` |
| [`2026-11-21_20-12-29-141_bug_bug-usmerenje-kod-univerziteta.md`](./closed/2026-11-21_20-12-29-141_bug_bug-usmerenje-kod-univerziteta.md) | bug | Bug - usmerenje kod univerziteta | `/simulations/238/cities/572?from=%2Fsimulations%2F238%2Fstates%2F1028%3Ftab%3Dcities&tab=universities` |
| [`2026-11-21_20-12-17-238_bug_nedostuppnost.md`](./closed/2026-11-21_20-12-17-238_bug_nedostuppnost.md) | bug | Nedostuppnost | `/simulations/238` |
| [`2026-11-21_20-08-48-745_improvement_organizacijas-tranice.md`](./closed/2026-11-21_20-08-48-745_improvement_organizacijas-tranice.md) | improvement | Organizacijas tranice | `/simulations/238/states/1020?tab=cities&view=table` |
| [`2026-11-21_19-59-34-724_improvement_klik-na-karticu-grada.md`](./closed/2026-11-21_19-59-34-724_improvement_klik-na-karticu-grada.md) | improvement | klik na karticu grada | `/simulations/237/states/1008?tab=cities` |
| [`2026-11-21_19-53-23-073_bug_bug-obracun-poteza.md`](./closed/2026-11-21_19-53-23-073_bug_bug-obracun-poteza.md) | bug | bug obracun poteza | `/simulations/237/states/1008` |
| [`2026-11-21_19-46-44-884_bug_nakon-klika-na-sacuvaj.md`](./closed/2026-11-21_19-46-44-884_bug_nakon-klika-na-sacuvaj.md) | bug | nakon klika na sacuvaj | `/simulations/237/states/1008?tab=economy&view=confederation` |
| [`2026-11-21_19-46-43-468_bug_cekam-dugo-da-se-izvrsi-operacija.md`](./closed/2026-11-21_19-46-43-468_bug_cekam-dugo-da-se-izvrsi-operacija.md) | bug | cekam dugo da se izvrsi operacija | `/simulations/237/cities/520?from=%2Fsimulations%2F237%2Fstates%2F1013%3Ftab%3Dcities&tab=infrastructure` |
| [`2026-11-21_19-46-08-680_bug_ogranicenje-vosjke-podredjenih-republika.md`](./closed/2026-11-21_19-46-08-680_bug_ogranicenje-vosjke-podredjenih-republika.md) | bug | Ogranicenje vosjke podredjenih republika | `/simulations/237/states/1008?tab=economy&view=confederation` |
| [`2026-11-21_19-45-22-367_bug_ne-vidi-se-sav-tekst-u-polju.md`](./closed/2026-11-21_19-45-22-367_bug_ne-vidi-se-sav-tekst-u-polju.md) | bug | ne vidi se sav tekst u polju | `/simulations/237/cities/520?from=%2Fsimulations%2F237%2Fstates%2F1013%3Ftab%3Dcities` |
<!-- FEEDBACK-BOARD:END -->
