# [Bug] Ujedinjenje - igrac ne preuzima AI domacina

- Datum: 2026-11-23T21:55:00.000Z
- Tip: bug
- Stranica: /simulations (ujedinjenje RS ↔ Srbija)
- Simulacija: (prijavljeno u chatu)

## Problem

Igrac vodi Republiku Srpsku; Srbija (AI) ponudi ujedinjenje. Nakon prihvatanja igrac treba da nastavi da upravlja ujedinjenom drzavom (Srbijom), a AI na Srbiji da prestane. Umjesto toga host je ostao AI, a igrac je izgubio kontrolu (rucno ispravljeno u partiji).

## Predlog resenja

Pri pripajanju igraceve drzave u AI domacina, player_id prelazi na domacina i Full AI se gasi.

## Sta je uradjeno

- Uzrok: mergeStates je samo brisao player_id sa pripajane; host (AI) zadrzavao player_id NULL i ukljucene mandate.
- Fix (REQ-SW-695): resolveUnificationPlayerControl — igrac pripajane preuzima AI host; mandati hosta enabled=0. Ako host vec ima drugog igraca, on ostaje vlasnik.
- Testovi: unification.test.js + unificationPlay.test.js.
- Datum: 2026-11-23
