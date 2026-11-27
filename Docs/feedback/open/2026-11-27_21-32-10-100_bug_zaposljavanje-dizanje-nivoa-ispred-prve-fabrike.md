# [Bug] Zaposljavanje dize postojece fabrike umjesto prve fabrike u praznom gradu

- Datum: 2026-11-27T21:32:10.100Z
- Tip: bug
- Stranica: /simulations/253/states/1155?tab=government
- Simulacija: 253

## Problem

`industryPlannerEmployment.bestStep` bira opciju sa najmanjim `(cost/jobs)/rate`. Dizanje nivoa u gradu koji vec ima fabriku cesto je jeftinije po radnom mjestu od `resolveFactoryBuildCost(0) / FACTORY_BASE_WORKERS` (~40 EUR/mjesto), pa pobjedjuje i kada drugi grad ima visoku nezaposlenost i **0 fabrika**.

BALKANIKA (253), SFR Jugoslavija, `industry.invest` T44: raspolozivo ~1.28M EUR, **78 invest akcija, 0 build**; skip "106 gradova ostaje iznad praga nezaposlenosti" i "106 gradova ceka novu fabriku: nema dovoljno novca" — kasa je potrosena na `keep_level` / nivoe, ne na prve fabrike.

Isti skor koristi savezna industrija preko `coveredCities` (sve clanice): republike sa postojecim pogonima dobijaju XP, prazni gradovi clanica cekaju.

Dodatno: `runIndustrySurplus` prvo `investInFactories`, pa tek onda `buildNewFactories`, a surplus dobija samo 25% kase — preostali novac opet ide u nivoe.

## Predlog resenja

- Gradovi bez fabrike (iznad praga nezaposlenosti, uz ukljucen `new_factory`): prioritet build-a nad bilo kojim invest u tom potezu, ili tezinski skor koji prvu fabriku stavlja ispred tipicnog level-upa.
- Alternativa: rezervisati cijenu prve fabrike po takvom gradu prije employment investicija.
- U surplusu: `buildNewFactories` prije `investInFactories` (ili ne ulagati nivoe dok prazni gradovi cekaju).
