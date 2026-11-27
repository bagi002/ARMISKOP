# [Unapredjenje] General ponavlja kupovinu koju nikad ne moze platiti

- Datum: 2026-11-27T20:02:42.376Z
- Tip: improvement
- Stranica: /simulations/253/armies
- Simulacija: 253

## Problem

Analiza AI (BALKANIKA 253), general.buy potezi 28-35 (6 vojski):
- "MIM-72GE Chaparral: nema budzeta" 23x, "CH-47D Chinook: nema budzeta" 12x, "M60: nema budzeta" 12x, "9K32M Strela-2ME" 10x.
- Isti skupi artikal se planira svakog poteza i preskace, a novac ostaje za jeftinije stavke; nema stednje ni zamjene.

## Predlog resenja

- Ako artikal nije pristupacan ni u N poteza: izabrati jeftiniju ponudu iste kategorije (npr. lakse PVO) ili manju kolicinu koja stane u budzet.
- Ili stedjeti: rezervisati dio budzeta vojske dok se ne skupi cijena (uz napomenu u izvjestaju).

## Sta je uradjeno

- Uzrok: general.buy bira najbolji PPP artikal; ako je skuplji od budzeta, samo ispisuje "nema budzeta" i ostatak novca ide jeftinijim kategorijama (puske…), pa se isti Chaparral/Chinook ponavlja svaki potez bez stednje ni jeftinije PVO.
- Fix (REQ-SW-721): loadBestOffers gurа i najjeftinije u alternative (do 5); planBuy kad nista ne staje stedi do cijene najjeftinijeg komada umjesto trošenja na kasnije kategorije; jeftinije alternative u listi se kupuju čim stanu u budzet.
- Datum: 2026-11-27
