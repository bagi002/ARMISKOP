# [Bug] Doprinos KF skida 95% bruto samo sa spoljne kase

- Datum: 2026-11-27T20:30:41.101Z
- Tip: bug
- Stranica: /simulations/253/states/1159?tab=economy&view=flow
- Simulacija: 253

## Problem

Clanica konfederacije (npr. Balkan 1960, doprinos 95%) placa doprinos kao procenat **bruto prihoda** poteza (teritorija + porez + fabrike), ali rashod `CONFEDERATION_CONTRIBUTION` ide iskljucivo u kasu **Spoljne obaveze** (`shared/economy/stateBudgetPolicy.js` EXPENSE_BUDGET).

Prihod se dijeli po udjelima kasa (default foreign ~15%). Posledica: spoljna kasa prima ~15% bruto, a gubi 95% bruto → ~−80% bruto po potezu u minusu, dok Industrija/Infrastruktura/Vojska ostaju pune. UN taksa, krediti i dalji doprinosi izgledaju "bankrot", iako ukupan budzet drzave nije prazan.

Kod: `applyConfederationTurnContributions` + `resolveExpenseBudget(CONFEDERATION_CONTRIBUTION) → foreign`; prihod `splitIncomeByShares` puni sve kase.

## Predlog resenja

Doprinos skidati srazmjerno sa svih kasa (ili sa ukupnog budzeta pa sync potova), ili forsati da udio/priliv spoljne kase pokrije doprinos prije skidanja. Netto posle doprinosa treba biti ono sto civilne kase dijele. Test: clanica 95% doprinos / 15% foreign → posle poteza foreign nije trajno u dubokom minusu dok ostale kase rastu.
