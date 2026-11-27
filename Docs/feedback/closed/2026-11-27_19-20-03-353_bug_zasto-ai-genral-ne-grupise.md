# [Bug] Zasto AI genral ne grupise

- Datum: 2026-11-27T19:20:03.353Z
- Tip: bug
- Stranica: /simulations/253/map
- Simulacija: 253

## Problem

Ai genral ne rasporedjuje ravnomejrno po cijeloj teritoriji vosjku u miru je li to okej
NE grupise bataljone u brigade

## Predlog resenja

MIslim da vam je potrebno unapredjavanje AI agenta genrala dalje

## Konzola pregledaca

```
[19:03:09.960] DEBUG [vite] hot updated: /src/components/StatisticsStatesPresets.jsx
[19:03:09.960] DEBUG [vite] hot updated: /src/components/StatisticsStatesPresets.jsx
[19:03:10.166] DEBUG [vite] hot updated: /src/styles/global.css
[19:04:29.874] DEBUG [vite] hot updated: /src/components/government/EngineerPerkSelect.jsx
[19:04:29.874] DEBUG [vite] hot updated: /src/components/government/EngineerPerkChip.jsx
[19:04:29.874] DEBUG [vite] hot updated: /src/components/government/StateGovernmentTab.jsx
[19:04:29.874] DEBUG [vite] hot updated: /src/components/government/PendingDecisionsBar.jsx
[19:04:29.875] DEBUG [vite] hot updated: /src/components/government/DecisionDossier.jsx
[19:04:29.875] DEBUG [vite] hot updated: /src/components/government/CandidatePicker.jsx
[19:04:29.875] DEBUG [vite] hot updated: /src/components/government/mandate/MinistryTimeline.jsx
[19:04:29.875] DEBUG [vite] hot updated: /src/components/government/MinistryDrawer.jsx
[19:04:29.875] DEBUG [vite] hot updated: /src/components/government/cabinet/CabinetBoard.jsx
[19:04:29.875] DEBUG [vite] hot updated: /src/components/government/MinisterSection.jsx
[19:04:29.876] DEBUG [vite] hot updated: /src/components/shell/DispatchTray.jsx
[19:04:29.876] DEBUG [vite] hot updated: /src/components/government/mandate/MandateOptionCard.jsx
[19:04:29.876] DEBUG [vite] hot updated: /src/components/government/directive/MinistryManagementSection.jsx
[19:04:29.876] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveCitiesTab.jsx
[19:04:29.876] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveMoneyTab.jsx
[19:04:29.876] DEBUG [vite] hot updated: /src/components/government/directive/DirectivePlanSummary.jsx
[19:04:29.877] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveActionList.jsx
[19:04:29.877] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveGoalsTab.jsx
[19:04:29.877] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveOverviewTab.jsx
[19:04:39.881] DEBUG [vite] hot updated: /src/components/government/EngineerPerkSelect.jsx
[19:04:39.881] DEBUG [vite] hot updated: /src/components/government/EngineerPerkChip.jsx
[19:04:39.881] DEBUG [vite] hot updated: /src/components/government/StateGovernmentTab.jsx
[19:04:39.881] DEBUG [vite] hot updated: /src/components/government/PendingDecisionsBar.jsx
[19:04:39.881] DEBUG [vite] hot updated: /src/components/government/DecisionDossier.jsx
[19:04:39.882] DEBUG [vite] hot updated: /src/components/government/CandidatePicker.jsx
[19:04:39.882] DEBUG [vite] hot updated: /src/components/government/mandate/MinistryTimeline.jsx
[19:04:39.882] DEBUG [vite] hot updated: /src/components/government/MinistryDrawer.jsx
[19:04:39.882] DEBUG [vite] hot updated: /src/components/government/cabinet/CabinetBoard.jsx
[19:04:39.882] DEBUG [vite] hot updated: /src/components/government/MinisterSection.jsx
[19:04:39.882] DEBUG [vite] hot updated: /src/components/shell/DispatchTray.jsx
[19:04:39.882] DEBUG [vite] hot updated: /src/components/government/mandate/MandateOptionCard.jsx
[19:04:39.882] DEBUG [vite] hot updated: /src/components/government/directive/MinistryManagementSection.jsx
[19:04:39.882] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveCitiesTab.jsx
[19:04:39.882] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveMoneyTab.jsx
[19:04:39.882] DEBUG [vite] hot updated: /src/components/government/directive/DirectivePlanSummary.jsx
[19:04:39.882] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveActionList.jsx
[19:04:39.882] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveGoalsTab.jsx
[19:04:39.882] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveOverviewTab.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/EngineerPerkSelect.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/EngineerPerkChip.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/StateGovernmentTab.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/PendingDecisionsBar.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/DecisionDossier.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/CandidatePicker.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/mandate/MinistryTimeline.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/MinistryDrawer.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/cabinet/CabinetBoard.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/MinisterSection.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/shell/DispatchTray.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/mandate/MandateOptionCard.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/directive/MinistryManagementSection.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveCitiesTab.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveMoneyTab.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/directive/DirectivePlanSummary.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveActionList.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveGoalsTab.jsx
[19:04:39.883] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveOverviewTab.jsx
[19:04:53.019] DEBUG [vite] hot updated: /src/components/government/EngineerPerkSelect.jsx
[19:04:53.019] DEBUG [vite] hot updated: /src/components/government/EngineerPerkChip.jsx
[19:04:53.019] DEBUG [vite] hot updated: /src/components/government/StateGovernmentTab.jsx
[19:04:53.020] DEBUG [vite] hot updated: /src/components/government/PendingDecisionsBar.jsx
[19:04:53.020] DEBUG [vite] hot updated: /src/components/government/DecisionDossier.jsx
[19:04:53.020] DEBUG [vite] hot updated: /src/components/government/CandidatePicker.jsx
[19:04:53.020] DEBUG [vite] hot updated: /src/components/government/mandate/MinistryTimeline.jsx
[19:04:53.020] DEBUG [vite] hot updated: /src/components/government/MinistryDrawer.jsx
[19:04:53.020] DEBUG [vite] hot updated: /src/components/government/cabinet/CabinetBoard.jsx
[19:04:53.020] DEBUG [vite] hot updated: /src/components/government/MinisterSection.jsx
[19:04:53.020] DEBUG [vite] hot updated: /src/components/shell/DispatchTray.jsx
[19:04:53.020] DEBUG [vite] hot updated: /src/components/government/mandate/MandateOptionCard.jsx
[19:04:53.020] DEBUG [vite] hot updated: /src/components/government/directive/MinistryManagementSection.jsx
[19:04:53.020] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveCitiesTab.jsx
[19:04:53.020] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveMoneyTab.jsx
[19:04:53.020] DEBUG [vite] hot updated: /src/components/government/directive/DirectivePlanSummary.jsx
[19:04:53.020] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveActionList.jsx
[19:04:53.021] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveGoalsTab.jsx
[19:04:53.021] DEBUG [vite] hot updated: /src/components/government/directive/DirectiveOverviewTab.jsx
[19:09:16.683] DEBUG [vite] hot updated: /src/styles/global.css
```

## Sta je uradjeno

- Uzrok (BALKANIKA 253): mirnodopski raspored salje svaki bataljon u drugi grad (150-500 km), a brigada je trazila 3 jedinice u krugu 150 km - zato nikad nije nastala. Raspored je birao samo gradove sa najjacom granicom (npr. Strumica, Stip, Veles na 40 km), pa Slovenija, Hrvatska i BiH nisu imale garnizone.
- Fix (REQ-SW-718): u miru radijus brigade x3 (formacija se ionako seli u jedan grad), brigada od 2 manevarske jedinice; raspored po teritoriji (tezina grada x razmak od zauzetih^2), ljepljivi grad samo ako nije preblizu drugom. Na kopiji BALKANIKA: SFRJ i Grcka grade brigade, SFRJ garnizoni Strumica, Zajecar, Subotica, Maribor, Herceg Novi, Struga.
- Datum: 2026-11-27
