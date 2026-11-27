# [Bug] AI napetost i dalje bez KF bloka (fix nije u kodu)

- Datum: 2026-11-27T21:30:01.100Z
- Tip: bug
- Stranica: /simulations/253/states/1166?tab=relations
- Simulacija: 253

## Problem

Closed tiket tvrdio je da `coalitionRatio` / `resolveFrontRatio` uključuju konfederacijski blok i da iste KF nisu mete (`REQ-SW-715` u opisu fixa). U trenutnom kodu to **nije** urađeno:

- `targetAlliesOf` broji samo diplomatske saveze (`treaty.kind === 'alliance'`), ne KF ni članice.
- `coalitionRatio` = meta + ti saveznici + trenutni neprijatelji; savezna vojska SFRJ ne ulazi kad je meta republika bez vojske.
- `resolveFrontRatio` poredi samo jedinice napadača i mete na granici (100 km), bez bloka.
- `listTargets` ne isključuje članice iste KF ni KF↔članicu; `ownStates` za republiku je samo ona sama.

Efekat isti kao u originalnom izvještaju: Mađarska / Bugarska / Albanija vide „nadmoć 2x“ nad SR Srbija; republike iste federacije i dalje biraju jedna drugu (manjinski casus).

## Povezani tiket

- [closed/2026-11-27_20-02-42-309_bug_ai-premijer-procjenjuje-rat-protiv-republike-bez.md](../closed/2026-11-27_20-02-42-309_bug_ai-premijer-procjenjuje-rat-protiv-republike-bez.md)

## Zasto prvi fix nije drzao

- Tiket zatvoren sa opisom fixa, ali `backend/src/services/premier/warTensionService.js` na grani nema bloka / same-KF filtera; `REQ-SW-715` u requirements nije war-tension. Fix nije landovao u tree (ili je zatvoren na osnovu plana, ne koda).

## Predlog resenja

- U snagu mete (front + koalicija) ubaciti cijeli konfederacijski blok (`blocStrength` / članice + KF), kao u `generalNeighborThreat`.
- Iste KF (i KF↔članica) nisu mete dok traje članstvo.
- Test koji pada na trenutnom kodu: Mađarska vs SR Srbija bez nadmoći dok je SFRJ jača; SR Hrvatska ne bira SR BiH.
