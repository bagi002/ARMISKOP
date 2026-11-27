# [Bug] UI kaze udio budzeta, kod skida % bruto prihoda poteza

- Datum: 2026-11-27T20:30:41.682Z
- Tip: bug
- Stranica: /simulations/253/states/1159?tab=relations&panel=confederation
- Simulacija: 253

## Problem

Na kartici clanice hint doprinosa je "udio budzeta po potezu" (`MemberConfederationPanel.jsx`); `MemberRightsList` pise "% budzeta po potezu".

Backend racuna doprinos kao `grossIncome * percent / 100` (teritorija + porez + fabrike) — komentar u `applyConfederationTurnContributions`. Igrac misli da daje udio ukupnog budzeta/kasa, a placa udio tekuceg bruto prihoda (sto lako premasuje spoljnu kasu; vidi tiket o skidanju sa foreign).

## Predlog resenja

Preimenovati sve labele/hintove doprinosa u "% bruto prihoda poteza (teritorija + porez + fabrike)". Uskladiti editor prava i map editor. Test: UI tekst odgovara stvarnoj formuli.
