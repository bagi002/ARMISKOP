# [Bug] education.focus konfederacije uvijek javlja da nema univerzitet

- Datum: 2026-11-27T21:28:12.300Z
- Tip: bug
- Stranica: /simulations/253/states/1155?tab=government
- Simulacija: 253

## Problem

SFR Jugoslavija (1155) na potezima 40–45 u `education.focus` stalno ima napomenu "Drzava nema univerzitet." i 0 akcija.

Isti savezni ministar u `education.invest` u istim potezima ulaze u univerzitete u Beogradu i Zagrebu (gradovi clanica) — planer investicija koristi `coveredCities` (REQ-SW-461).

Uzrok: `planEducationFocus` zove `listStateUniversities(simulationId, stateId)` koji filtrira samo `c.state_id = ?` (vlasnik grada). Savezna drzava nema sopstvenih gradova (0), pa focus nikad ne vidi univerzitete clanica. Isti uski opseg imaju `countStateFactories` i `loadStateSkillLevels` u `educationFocusRepository.js`, dok `loadStateLaborMarket` vec gleda clanice.

## Predlog resenja

- `education.focus` za konfederaciju: isti skup gradova/univerziteta/fabrika kao `education.invest` (`coveredCities` / clanice KF).
- Tezine vjestina racunati nad fabrikama i inzenjerima tog pokrivenog podrucja, ne samo praznog saveznog state_id.
