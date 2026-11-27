# [Bug] Imenovanje ministra ne seli work_state_id inzenjera

- Datum: 2026-11-27T21:32:12.300Z
- Tip: bug
- Stranica: /simulations/253/states/1156?tab=government
- Simulacija: 253
- Povezani tiket: [open/2026-11-27_21-28-10-100_bug_clanice-kf-bez-inzenjera-i-dalje-bez-vlad.md](./2026-11-27_21-28-10-100_bug_clanice-kf-bez-inzenjera-i-dalje-bez-vlad.md)

## Problem

Closed tiket 20-02-42-343 tvrdi da pri imenovanju iz rezervnog bazena KF inzenjer seli `work_state_id` u clanicu. U kodu `appointEngineerToPost` (`governmentAppointment.js`) samo cisti fabriku / unemployed i upisuje karijeru — **`workStateId` ostaje stari**.

`interior.successor` i `premier.appoint` oba idu tom putem. Posledica: post je u republici A, a trziste rada / emigracija / filteri po `work_state_id` i dalje vide drzavu B. Bez selidbe, cak i kad se siri bazen kandidata, lokalni broj inzenjera clanice ostaje 0 (SI/CG/MK na T45: 0 inzenjera u stanju, prazna vlada).

## Predlog resenja

- U `appointEngineerToPost` postaviti `workStateId: state.id` (i `arrivedStateTurn` ako postoji).
- Test: clanica imenuje inzenjera sa `work_state_id` savezne/druge clanice → red ima `work_state_id` clanice.
