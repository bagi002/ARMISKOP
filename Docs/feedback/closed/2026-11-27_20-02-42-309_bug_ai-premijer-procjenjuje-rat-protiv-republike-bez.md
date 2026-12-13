# [Bug] AI premijer procjenjuje rat protiv republike bez snage federacije

- Datum: 2026-11-27T20:02:42.309Z
- Tip: bug
- Stranica: /simulations/253/states/1166?tab=relations
- Simulacija: 253

## Problem

Analiza AI (BALKANIKA 253, potez 34-35), izvjestaji premier.war:
- Madjarska prema SR Srbija: napetost 35 (nadmoc 2x +20, teritorijalna pretenzija +30). Bugarska i Albanija takodje racunaju "nadmoc 2x" nad SR Srbija i SR Crna Gora.
- Uzrok u kodu: warTensionService.coalitionRatio / resolveFrontRatio broje samo vojsku mete i saveze iz diplomatije (targetAlliesOf). Republika nema sopstvenu vojsku (KF ne dozvoljava), a stiti je savezna vojska SFRJ (stateId 1155) koja se ne broji. Napad na republiku je u stvarnosti rat sa cijelom federacijom.
- Uz to republike iste federacije procjenjuju rat jedna protiv druge (SR Hrvatska prema SR BiH napetost 15.6, SR BiH prema SR Srbija/SR Crna Gora 15.6 "nasa nacionalnost u njihovom gradu"), iako nijedna nema vojsku i lojalne su federaciji (1967).

## Predlog resenja

- U snagu mete (i front i koaliciju) dodati konfederaciju mete i ostale clanice te konfederacije (cijeli blok), kao sto vec radi blocStrength u generalNeighborThreat.
- Republike iste konfederacije ne biraju jedna drugu za metu dok traje clanstvo (osim kod proglasene nezavisnosti / separatizma).
- Test: Madjarska prema SR Srbija nema nadmoc kada je SFRJ jaca.

## Sta je uradjeno

- Uzrok: `coalitionRatio` / `resolveFrontRatio` brojali su samo vojsku mete i diplomatske saveznike; republike bez vojske dobile su lažnu nadmoć, a savezna vojska KF nije ulazila u račun. Clanice iste KF su se medusobno birale za metu.
- Fix: snaga mete uključuje cijeli konfederacijski blok (KF + clanice) u front i koaliciju; iste KF (i KF↔clanica) nisu mete dok traje članstvo (`REQ-SW-715`). Test: Mađarska vs SR Srbija bez nadmoći kad je SFRJ jača.
- Datum: 2026-11-27
