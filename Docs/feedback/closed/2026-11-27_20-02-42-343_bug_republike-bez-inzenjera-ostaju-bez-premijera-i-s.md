# [Bug] Republike bez inzenjera ostaju bez premijera i svih ministara

- Datum: 2026-11-27T20:02:42.343Z
- Tip: bug
- Stranica: /simulations/253/states/1156?tab=government
- Simulacija: 253

## Problem

Analiza AI (BALKANIKA 253): SR Slovenija, SR Crna Gora i SR Makedonija imaju 0 inzenjera i 0 univerziteta.
- interior.successor: "Drzava nema slobodnog inzenjera za premijera" (34x u potezima 28-35).
- premier.appoint: "Bez kandidata ostaje prazno: Ministarstvo odbrane, prosvete, industrije, infrastrukture, spoljnih poslova, finansija" - slobodnih kandidata 0.
- Istovremeno SR Rumunija ima 130 inzenjera (13 univerziteta), Madjarska 41, Grcka 28.
- Posledica: ministarstva republika ne rade, predlog budzeta pise "bez mandata ministra: zadrzava sadasnji priliv", a republika nikad ne dobije univerzitet ni inzenjere (zatvoren krug: 95% doprinosa ide federaciji).

## Predlog resenja

- Drzava bez kandidata dobija podrazumijevanog (neinzenjerskog) funkcionera sa osnovnom snagom, ili moze imenovati inzenjera iz iste konfederacije / iste nacionalnosti.
- Alternativa: savezni ministri formalno vode resore republike bez ministra (vec pokrivaju gradove clanica).
- Provjeriti i migraciju inzenjera: zasto ne idu iz drzava sa viskom (Rumunija) u drzave bez ijednog.

## Sta je uradjeno

- Uzrok: `interior.successor` i `premier.appoint` birali su samo inzenjere sa `work_state` u samoj clanici (REQ-SW-512). Republike sa 0 inzenjera (i 0 univerziteta) nikad nisu dobile premijera ni ministre — zatvoren krug. Brain-drain selidba ne ide unutar konfederacije (isto trziste rada).
- Fix: REQ-SW-717 — lokalni kandidati i dalje prvi; kada lokalni bazen nestane, kabinet uzima rezervu iz drugih clanica / savezne drzave (prednost titularne nacionalnosti). Pri imenovanju inzenjer seli `work_state_id` u tu clanicu. Isti bazen za GM listu i rucno imenovanje.
- Datum: 2026-11-27
