# [Bug] maxPerUniversity 200k blokira cilj Manjak radnika dok fale inzenjeri

- Datum: 2026-11-27T21:28:15.600Z
- Tip: bug
- Stranica: /simulations/253/states/1166?tab=government
- Simulacija: 253

## Problem

Na BALKANIKA (253), `education.invest` T44 za drzave sa zategnutim trzistem rada:
- NR Bugarska, Kraljevina Grcka, SR Rumunija — skip oblika: "Sledeci nivo univerziteta … (3 -> 4) kosta oko 122.000 EUR, **vise od ogranicenja po univerzitetu (200.000 EUR)**" unutar cilja `labor_shortage`.
- Madjarska: industrija odlaze rast jer je trziste zategnuto ("treba obrazovanje / racionalizacija"), a obrazovanje na istom potezu ne moze dignuti nivoe zbog `maxPerUniversity: 200000` (default u `educationDirectivePolicy.js`).

Faza viska skida limity (`liftSurplusCaps` u `ministryDirectiveCore.js`), ali `labor_shortage` radi u fazi ciljeva **prije** viska, pa ostaje blokiran. Premijer `tuneMinisters` podize max* samo ako su ispod defaulta — default 200k se ne dira, a jedan pun nivo na L3+ cesto kosta blizu ili preko tog limita kad se sabere sa vec potrosenim u potezu.

## Predlog resenja

- Za `labor_shortage` (i `more_graduates` kad je trziste zategnuto): dozvoli jedan pun nivo preko `maxPerUniversity` isto kao komentar REQ-SW-506 za invest, ili privremeno skini limit dok traje manjak radnika.
- Alternativa: premijer pri zategnutom trzistu podize `maxPerUniversity` iznad cijene sledeceg nivoa najjeftinijeg univerziteta.
