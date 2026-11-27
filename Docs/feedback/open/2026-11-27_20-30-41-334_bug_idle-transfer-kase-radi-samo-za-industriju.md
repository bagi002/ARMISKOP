# [Bug] Idle transfer kase radi samo za industriju — infrastruktura zarobljava novac

- Datum: 2026-11-27T20:30:41.334Z
- Tip: bug
- Stranica: /simulations/253/states/1155?tab=economy&view=budgets
- Simulacija: 253

## Problem

`redistributeIdleMinistryCash` (`ministerIdleTransfer.js`) odmah izlazi ako `ministry !== 'industry'`. Planer infrastrukture nikad ne postavlja `idleCash`.

Kad je infrastruktura na Cuvaru (`budgetSharePercent: 30`) ili sa `maxPerCity`, vecina priliva u kasi Infrastruktura ostaje nepotrosena zauvijek. Industrija pri zategnutom trzistu premjesta idle u obrazovanje/infra; obrnuto (labavo trziste, fale poslovi) — zarobljeni infra novac ne ide industriji.

Politika u `idlePotTransferPolicy` komentarise trap za infra surplus/caps, ali hook nikad nije ukljucen za infrastrukturu.

## Predlog resenja

Kad infrastruktura ne moze korisno trositi (keeper + labour slack / remaining >> reserve), oznaciti `idleCash` i dozvoliti `redistributeIdleMinistryCash` za infrastructure → industry/education. Test: Cuvar infra sa velikim potom posle poteza prenosi visak u industriju pri visokoj nezaposlenosti.
