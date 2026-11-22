# [Bug] Detaljna anlaiza

- Datum: 2026-11-22T20:26:07.367Z
- Tip: bug
- Stranica: /simulations/245
- Simulacija: 245

## Problem

Provjeirti sta se desiloz aston je enstala konfederacija  BiH i kako

## Predlog resenja

(nema)

## Konzola pregledaca

```
[20:16:45.040] DEBUG [vite] hot updated: /src/components/shell/EndTurnButton.jsx
[20:16:45.041] DEBUG [vite] hot updated: /src/components/multiplayer/MultiplayerReadyButton.jsx
[20:16:45.044] DEBUG [vite] hot updated: /src/components/shell/GameShell.jsx
[20:16:45.044] DEBUG [vite] hot updated: /src/components/shell/TurnControl.jsx
[20:16:45.044] DEBUG [vite] hot updated: /src/components/shell/TurnControl.jsx
[20:16:45.218] DEBUG [vite] hot updated: /src/styles/global.css
```

## Sta je uradjeno

### Sta se desilo u SIMULA
- Federacija BiH (AI) je u potezu 25 proglasila nezavisnost jer je odnos sa BiH pao na −24 (prag leaveRelation −20), nakon niza odbijenih zahtjeva za prava (−12 po odbijanju).
- Ostala je samo RS → instant raspad KF u RS (REQ-SW-648 staro ponasanje) + prenos UN stolice na RS.

### Fix mehanike
- Raspad KF na 1 clanicu nije vise instant: prvo odgovor na nezavisnost; ako nije rat → +5 poteza mira; ako je rat → tek nakon mira pa +5 (REQ-SW-648/667).
- Stav clanice (REQ-SW-668/669): kontinuum `powerBias` (−50…+50) i `independenceDesire` (0…100%); diskretni labeli su izvedeni. Vlasnik clanice setuje ciljeve; auto-drift na interakcijama sa KF.
- AI premijer KF (`confederationBalancePolicy`): daje sto manje prava; ako je klima masovno "jace republike" popusta vise; ako bi odbijanje gurnulo clanicu ispod leaveRelation, prihvata uz minimalnu kontru radi opstanka KF; na nezavisnost rat tek ispod odnosa −30.
- Balkan 1997: FBiH = confederation+loyal; RS = republic+open.

### Popravka partije SIMULA
- BiH KF vracena (clanice RS+FBiH, OS BiH, UN stolika BiH).
- Odnos BiH–FBiH = +78; FBiH stav loyal/confederation.
- Datum: 2026-11-22
