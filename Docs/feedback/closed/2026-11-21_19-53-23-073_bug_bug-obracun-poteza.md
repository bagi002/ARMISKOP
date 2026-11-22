# [Bug] bug obracun poteza

- Datum: 2026-11-21T19:53:23.073Z
- Tip: bug
- Stranica: /simulations/237/states/1008
- Simulacija: 237

## Problem

chunk-XPR23Y44.js?v=e05c8e4a:21549 Download the React DevTools for a better development experience: https://reactjs.org/link/react-devtools
:3001/api/simulations/237/multiplayer/command-summary:1  Failed to load resource: the server responded with a status of 400 (Bad Request)
:3001/api/simulations/237/states/1008/finances:1  Failed to load resource: the server responded with a status of 400 (Bad Request)
:3001/api/simulations/237/multiplayer/command-summary:1  Failed to load resource: the server responded with a status of 400 (Bad Request)
:3001/api/simulations/237/states/1008/finances:1  Failed to load resource: the server responded with a status of 400 (Bad Request)
:3001/api/simulations/237/states/1008/finances:1  Failed to load resource: the server responded with a status of 400 (Bad Request)
:3001/api/simulations/237/multiplayer/command-summary:1  Failed to load resource: the server responded with a status of 400 (Bad Request)
:3001/api/simulations/237/states/1008/finances:1  Failed to load resource: the server responded with a status of 400 (Bad Request)

## Predlog resenja

(nema)

## Sta je uradjeno

- Uzrok: simptom istog writeMutex deadlocka posle "Sacuvaj doprinose" — finance/command-summary zahtevi su padali ili cekali dok je katanac bio zapeo.
- Fix: isti reentrantni writeMutex / gate fix kao za bug cuvanja doprinosa.
- Datum: 2026-11-21
