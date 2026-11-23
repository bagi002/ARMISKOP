# [Bug] Lazno prihvatanje

- Datum: 2026-11-22T22:50:58.704Z
- Tip: bug
- Stranica: /simulations/245/states/1059?tab=relations&panel=confederation
- Simulacija: 245

## Problem

Doslo mi je obavjestenje da je konfederacija prihvatila moj predlog a zapravo nije i nsita s epromjenilo nije

## Predlog resenja

(nema)

## Konzola pregledaca

```
[22:32:39.642] ERROR Warning: A props object containing a "key" prop is being spread into JSX:
  let props = %s;
  <%s {...props} />
React keys must be passed directly to JSX without using spread:
  let props = %s;
  <%s key={someKey} {...props} />%s {key: someKey, opacity: ..., fill: ..., stroke: ..., strokeWidth: ..., strokeDasharray: ..., strokeLinecap: ..., strokeLinejoin: ..., x: ..., y: ..., width: ..., height: ..., rx: ...} rect {opacity: ..., fill: ..., stroke: ..., strokeWidth: ..., strokeDasharray: ..., strokeLinecap: ..., strokeLinejoin: ..., x: ..., y: ..., width: ..., height: ..., rx: ...} rect 
    at UnitSymbol (http://192.168.0.100:5173/src/components/units/UnitSymbol.jsx:93:23)
    at span
    at button
    at article
    at li
    at ArmyOrgChartNode (http://192.168.0.100:5173/src/components/ArmyOrgChartNode.jsx:45:29)
    at ul
    at li
    at ul
    at div
    at div
    at section
    at GamePanel (http://192.168.0.100:5173/src/components/ui/GamePanel.jsx:17:26)
    at ArmyOrgChart (http://192.168.0.100:5173/src/components/ArmyOrgChart.jsx:43:25)
    at div
    at ArmyStructur…
[22:32:39.645] ERROR Warning: A props object containing a "key" prop is being spread into JSX:
  let props = %s;
  <%s {...props} />
React keys must be passed directly to JSX without using spread:
  let props = %s;
  <%s key={someKey} {...props} />%s {key: someKey, opacity: ..., fill: ..., stroke: ..., strokeWidth: ..., strokeDasharray: ..., strokeLinecap: ..., strokeLinejoin: ..., x1: ..., y1: ..., x2: ..., y2: ...} line {opacity: ..., fill: ..., stroke: ..., strokeWidth: ..., strokeDasharray: ..., strokeLinecap: ..., strokeLinejoin: ..., x1: ..., y1: ..., x2: ..., y2: ...} line 
    at UnitSymbol (http://192.168.0.100:5173/src/components/units/UnitSymbol.jsx:93:23)
    at span
    at button
    at article
    at li
    at ArmyOrgChartNode (http://192.168.0.100:5173/src/components/ArmyOrgChartNode.jsx:45:29)
    at ul
    at li
    at ul
    at div
    at div
    at section
    at GamePanel (http://192.168.0.100:5173/src/components/ui/GamePanel.jsx:17:26)
    at ArmyOrgChart (http://192.168.0.100:5173/src/components/ArmyOrgChart.jsx:43:25)
    at div
    at ArmyStructur…
[22:33:25.384] DEBUG [vite] hot updated: /src/components/ArmyContractAllocation.jsx
[22:33:36.740] DEBUG [vite] hot updated: /src/components/ArmyProcurementPanel.jsx
[22:33:36.750] DEBUG [vite] hot updated: /src/components/ArmyWeaponStackModal.jsx
[22:34:43.439] DEBUG [vite] hot updated: /src/styles/global.css
[22:34:43.439] DEBUG [vite] hot updated: /src/styles/global.css
[22:34:43.440] DEBUG [vite] hot updated: /src/styles/global.css
[22:34:43.441] DEBUG [vite] hot updated: /src/styles/global.css
[22:40:53.592] DEBUG [vite] hot updated: /src/components/government/StateGovernmentTab.jsx
[22:40:53.592] DEBUG [vite] hot updated: /src/components/government/PendingDecisionsBar.jsx
[22:40:53.592] DEBUG [vite] hot updated: /src/components/government/DecisionDossier.jsx
[22:40:53.592] DEBUG [vite] hot updated: /src/components/government/CandidatePicker.jsx
[22:40:53.592] DEBUG [vite] hot updated: /src/components/government/mandate/MinistryTimeline.jsx
[22:40:53.592] DEBUG [vite] hot updated: /src/components/diplomacy/relations/RelationsBrief.jsx
[22:40:53.592] DEBUG [vite] hot updated: /src/components/government/PendingDecisionActions.jsx
[22:40:53.592] DEBUG [vite] hot updated: /src/components/government/EngineerPerkSelect.jsx
[22:40:53.592] DEBUG [vite] hot updated: /src/components/government/EngineerPerkChip.jsx
[22:40:53.592] DEBUG [vite] hot updated: /src/components/government/MinistryDrawer.jsx
[22:40:53.592] DEBUG [vite] hot updated: /src/components/government/cabinet/CabinetBoard.jsx
[22:40:53.592] DEBUG [vite] hot updated: /src/components/government/MinisterSection.jsx
[22:40:53.592] DEBUG [vite] hot updated: /src/components/shell/DispatchTray.jsx
[22:40:53.592] DEBUG [vite] hot updated: /src/components/government/mandate/MandateOptionCard.jsx
[22:40:53.592] DEBUG [vite] hot updated: /src/components/government/directive/MinistryManagementSection.jsx
[22:40:53.593] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveCitiesTab.jsx
[22:40:53.593] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveMoneyTab.jsx
[22:40:53.593] DEBUG [vite] hot updated: /src/components/government/directive/DirectivePlanSummary.jsx
[22:40:53.593] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveActionList.jsx
[22:40:53.593] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveOverviewTab.jsx
[22:40:53.593] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveGoalsTab.jsx
[22:40:55.880] DEBUG [vite] hot updated: /src/components/government/StateGovernmentTab.jsx
[22:40:55.880] DEBUG [vite] hot updated: /src/components/government/PendingDecisionsBar.jsx
[22:40:55.880] DEBUG [vite] hot updated: /src/components/government/DecisionDossier.jsx
[22:40:55.880] DEBUG [vite] hot updated: /src/components/government/CandidatePicker.jsx
[22:40:55.880] DEBUG [vite] hot updated: /src/components/government/mandate/MinistryTimeline.jsx
[22:40:55.880] DEBUG [vite] hot updated: /src/components/diplomacy/relations/RelationsBrief.jsx
[22:40:55.880] DEBUG [vite] hot updated: /src/components/government/PendingDecisionActions.jsx
[22:40:55.880] DEBUG [vite] hot updated: /src/components/government/EngineerPerkSelect.jsx
[22:40:55.880] DEBUG [vite] hot updated: /src/components/government/EngineerPerkChip.jsx
[22:40:55.880] DEBUG [vite] hot updated: /src/components/government/MinistryDrawer.jsx
[22:40:55.881] DEBUG [vite] hot updated: /src/components/government/cabinet/CabinetBoard.jsx
[22:40:55.881] DEBUG [vite] hot updated: /src/components/government/MinisterSection.jsx
[22:40:55.881] DEBUG [vite] hot updated: /src/components/shell/DispatchTray.jsx
[22:40:55.881] DEBUG [vite] hot updated: /src/components/government/mandate/MandateOptionCard.jsx
[22:40:55.881] DEBUG [vite] hot updated: /src/components/government/directive/MinistryManagementSection.jsx
[22:40:55.881] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveCitiesTab.jsx
[22:40:55.881] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveMoneyTab.jsx
[22:40:55.881] DEBUG [vite] hot updated: /src/components/government/directive/DirectivePlanSummary.jsx
[22:40:55.881] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveActionList.jsx
[22:40:55.881] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveOverviewTab.jsx
[22:40:55.881] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveGoalsTab.jsx
[22:41:23.670] DEBUG [vite] hot updated: /src/components/diplomacy/confederation/ConfederationOverviewPanel.jsx
[22:41:23.671] DEBUG [vite] hot updated: /src/components/diplomacy/confederation/MemberConfederationPanel.jsx
[22:41:23.671] DEBUG [vite] hot updated: /src/components/diplomacy/MemberStanceGauges.jsx
[22:41:23.671] DEBUG [vite] hot updated: /src/components/diplomacy/ConfederationMembersStanceCard.jsx
[22:41:27.818] DEBUG [vite] hot updated: /src/components/diplomacy/ConfederationMembersStanceCard.jsx
[22:44:43.636] DEBUG [vite] hot updated: /src/components/units/UnitSymbol.jsx
```

## Analiza

Trsazio sma doprinose 35 pise da sam trazio 50

## Odobrenje / napomena

Treba viditizasto pise da sam stavio 50 i autoamtski duu samoj simulaciji prebaciti doprinos republike srpske na 40 kao privremno resenje

## Sta je uradjeno

- Uzrok: forma predloga je slala 35%, ali endpoint potvrde odluke (`simulationGovernmentController.answerDecision`) prosljedjivao je samo `passageTurns/splitPercent/targetArmyId` — `contributionPercent` i `rules` su odbacivani. Backend je zato poslao KF pocetni payload depese (trenutnih 50%), KF je "prihvatila" 50% i nista se nije promijenilo. Isti bug je gutao i kontru KF na zahtjev republike.
- Fix: controller sada prosljedjuje `contributionPercent` i `rules` u `applyRightsDemandCounter`. REQ-SW-662 dopunjen, runtime dijagram azuriran.
- Privremeno: u simulaciji 245 doprinos Republike Srpske (1059) ka BiH postavljen na 40% direktno u bazi (backup: `backend/data/backups/manual-before-rs-contribution-40-2026-11-22.sqlite`).
- Datum: 2026-11-22
