# [Bug] KF gradi univerzitet, clanica placa odrzavanje iz prazne kase Obrazovanje

- Datum: 2026-11-27T20:30:41.451Z
- Tip: bug
- Stranica: /simulations/253/states/1159?tab=economy
- Simulacija: 253

## Problem

Savezni ministar obrazovanja ulaze u gradove clanica, ali `chargeAndDecayUniversities` skida `UNIVERSITY_UPKEEP` sa `city.stateId` (vlasnik grada = republika), ne sa KF.

Kod clanica sa doprinosom 95% Obrazovanje prima mali udio od ostatka prihoda → kasa ide u minus zbog upkeep-a univerziteta koje je platila KF. Forecast KF obrazovanja racuna upkeep samo za KF-vlasnicke gradove (`ministryPlannerInput`), pa KF mandat ne "vidi" buduci teret clanice.

Povezano sa zatvorenim tiketom o saveznom ministru / Sarajevu (upkeep payer je drugi bug).

## Predlog resenja

Odrzavanje KF-izgradjenih univerziteta naplacivati KF (ili auto-transfer upkeep KF → clanica), ili blokirati gradnju koju clanica ne moze drzati. Test: KF gradi uni u gradu clanice → upkeep ne gura Obrazovanje clanice u minus dok KF kasa ostaje zdrava.
