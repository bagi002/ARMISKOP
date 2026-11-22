# [Bug] Ai odnsoi clanice

- Datum: 2026-11-22T21:59:32.245Z
- Tip: bug
- Stranica: /simulations/245/states/1059?tab=relations&panel=confederation
- Simulacija: 245

## Problem

Raspored scenarija: 1997–2005: republika -40 · nezavisnost 75% — ne vazi dok clanicu vodi igrac.

Prvo ovo ne treba da se vidi nigdje u UI

drugo u oovom scenarijus ve dok su clanice treba d aveze psotavke za federaciju i republiku sropsku znaci  trajno 


Federacija je amksimalno za konfederaciju jaku i 0% za nezavisnsot tj tezi tom kroz svoje odluke nije samoz akucano vec tako igra sam calnica

## Predlog resenja

Trazi ozbiljniju analziu i sirpavke

## Konzola pregledaca

```
[21:44:05.703] DEBUG [vite] hot updated: /src/components/diplomacy/MemberGoalsCard.jsx
[21:44:05.704] DEBUG [vite] hot updated: /src/components/diplomacy/ConfederationObligationsCard.jsx
[21:44:05.704] DEBUG [vite] hot updated: /src/components/diplomacy/relations/RelationsWorkspace.jsx
[21:44:13.223] DEBUG [vite] hot updated: /src/components/diplomacy/MemberGoalsCard.jsx
[21:44:24.785] DEBUG [vite] hot updated: /src/styles/global.css
[21:44:28.644] DEBUG [vite] hot updated: /src/styles/global.css
[21:45:36.138] ERROR SyntaxError: The requested module '/src/api/simulationStateFinanceApi.js?t=1795383936096' does not provide an export named 'saveConfederationGoals'
[21:45:36.138] ERROR [hmr] Failed to reload /src/components/diplomacy/MemberGoalsCard.jsx. This could be due to syntax errors or importing non-existent modules. (see errors above)
[21:45:36.161] ERROR SyntaxError: The requested module '/src/api/simulationStateFinanceApi.js?t=1795383936096' does not provide an export named 'saveConfederationGoals'
[21:45:36.161] ERROR [hmr] Failed to reload /src/pages/SimulationStatePage.jsx. This could be due to syntax errors or importing non-existent modules. (see errors above)
[21:45:36.161] DEBUG [vite] hot updated: /src/pages/SimulationStatePage.jsx
[21:45:36.161] DEBUG [vite] hot updated: /src/components/state/ConfederationContributionsCard.jsx
[21:45:36.161] DEBUG [vite] hot updated: /src/components/state/ConfederationRulesCard.jsx
[21:45:36.161] DEBUG [vite] hot updated: /src/components/state/StateBudgetPotsCard.jsx
[21:45:36.161] DEBUG [vite] hot updated: /src/components/state/StateLoansCard.jsx
[21:45:36.161] DEBUG [vite] hot updated: /src/components/state/armyBudget/ArmyBudgetsPanel.jsx
[21:45:36.162] DEBUG [vite] hot updated: /src/components/state/StateBudgetTransferForm.jsx
[21:45:36.162] DEBUG [vite] hot updated: /src/components/diplomacy/MemberGoalsCard.jsx
[21:45:45.314] ERROR [hmr] Failed to reload /src/components/diplomacy/MemberGoalsCard.jsx. This could be due to syntax errors or importing non-existent modules. (see errors above)
[21:45:45.314] DEBUG [vite] hot updated: /src/components/diplomacy/MemberGoalsCard.jsx
[21:45:54.966] DEBUG [vite] hot updated: /src/components/state/ConfederationRulesCard.jsx
[21:45:54.966] DEBUG [vite] hot updated: /src/components/state/ConfederationRulesCard.jsx
[21:45:57.876] DEBUG [vite] hot updated: /src/components/state/ConfederationRulesCard.jsx
[21:46:01.614] DEBUG [vite] hot updated: /src/styles/global.css
[21:46:07.412] DEBUG [vite] hot updated: /src/components/state/ConfederationRulesCard.jsx
[21:46:30.697] DEBUG [vite] hot updated: /src/components/diplomacy/ConfederationMembersStanceCard.jsx
[21:46:30.698] DEBUG [vite] hot updated: /src/components/diplomacy/MemberStanceGauges.jsx
[21:46:59.973] DEBUG [vite] hot updated: /src/components/diplomacy/ConfederationMembersStanceCard.jsx
[21:46:59.973] DEBUG [vite] hot updated: /src/components/diplomacy/MemberStanceGauges.jsx
[21:47:08.275] DEBUG [vite] hot updated: /src/components/diplomacy/ConfederationMembersStanceCard.jsx
[21:47:08.309] ERROR [hmr] Failed to reload /src/components/diplomacy/ConfederationObligationsCard.jsx. This could be due to syntax errors or importing non-existent modules. (see errors above)
[21:47:08.309] DEBUG [vite] hot updated: /src/components/diplomacy/ConfederationObligationsCard.jsx
[21:47:08.322] DEBUG [vite] hot updated: /src/components/diplomacy/relations/RelationsWorkspace.jsx
[21:47:17.043] DEBUG [vite] hot updated: /src/styles/global.css
[21:54:31.962] DEBUG [vite] hot updated: /src/components/diplomacy/ConfederationMembersStanceCard.jsx
[21:54:42.370] DEBUG [vite] hot updated: /src/components/diplomacy/MemberStanceGauges.jsx
[21:54:42.371] DEBUG [vite] hot updated: /src/components/diplomacy/confederation/MemberRightsList.jsx
[21:54:42.381] DEBUG [vite] hot updated: /src/components/diplomacy/confederation/MemberConfederationPanel.jsx
[21:55:06.727] DEBUG [vite] hot updated: /src/styles/global.css
[21:55:11.291] DEBUG [vite] hot updated: /src/styles/global.css
[21:55:54.400] DEBUG [vite] hot updated: /src/styles/global.css
```

## Sta je uradjeno

- Uzrok: UI je prikazivao raspored scenarija (interna mehanika AI), a stav FBiH/RS u Balkan 1997 se pomjerao driftom i rasporedom umjesto da bude trajan; FBiH nije bila na maksimumu za KF.
- Fix: REQ-SW-675 — raspored se vise ne salje u API niti prikazuje (nema ni oznake "AI · raspored"). Novo pravilo scenarija stanceLocked: stav je trajan dok je drzava clanica (bez drifta iz zahtjeva/doprinosa i bez rasporeda). Balkan 1997: Federacija BiH +50 / 0%, Republika Srpska -40 / 75%, obje trajno; AI clanica igra po tom stavu (FBiH ne trazi nizi doprinos ni prava i ne napusta KF). Aktivne partije sa BiH dobijaju to migracijom confederation-stance-locked-balkan-v1 pri startu backenda. U UI clanica ima oznaku "Stalan stav".
- Datum: 2026-11-22
