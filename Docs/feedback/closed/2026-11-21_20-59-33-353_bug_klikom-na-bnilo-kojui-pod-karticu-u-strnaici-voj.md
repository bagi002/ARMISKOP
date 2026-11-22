# [Bug] Klikom na bnilo kojui -pod karticu u strnaici vojske

- Datum: 2026-11-21T20:59:33.353Z
- Tip: bug
- Stranica: /simulations/238/armies/252
- Simulacija: 238

## Problem

NAkon klika na bilo koju pod akrticu na stranici konkretne vojek naoruzanje raspored ona se ne otvori i nsit avise ne radi UI blokira nakon klika nstranicu jedn evosjke cio UI je blokiran

## Predlog resenja

(nema)

## Sta je uradjeno

- Uzrok: GameModal size=side (Detalji cvora / drawer oruzja) i action modali vojske su imali fullscreen backdrop (z-index 40) koji je gutovao klikove na pod-kartice; tokom isSaving/busy `onClose` je bio uklonjen pa se backdrop nije mogao skinuti.
- Fix: side backdrop `pointer-events: none` (panel i dalje prima dogadjaje); army modali i ConfirmDialog uvijek proslijedjuju onClose; useDragScroll cisti pointer i na blur/visibilitychange.
- Datum: 2026-11-21
