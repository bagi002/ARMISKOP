# [Bug] nemogu nsita kjliknut

- Datum: 2026-11-21T20:49:29.697Z
- Tip: bug
- Stranica: /simulations/238/armies/252
- Simulacija: 238

## Problem

Nakon sto na stranici vojske hocu da kliknem na raspored sve bliookira i ne da mi vise ni na sta da kliknem

## Predlog resenja

(nema)

## Sta je uradjeno

- Uzrok: bocni GameModal "Detalji cvora" (Raspored) je imao `onClose={isSaving ? undefined : onClose}`, pa dok traje cuvanje backdrop (z-index 40, cijeli ekran) nije se mogao skinuti; useDragScroll je takodje mogao ostaviti pointer capture / isDragging posle otvaranja modala.
- Fix: ArmyNodePopup uvijek proslijedjuje `onClose` (akcije i dalje disabled dok traje cuvanje); useDragScroll ignorise dugmad/kartice, cisti capture na window pointerup/cancel i lostpointercapture.
- Datum: 2026-11-21
