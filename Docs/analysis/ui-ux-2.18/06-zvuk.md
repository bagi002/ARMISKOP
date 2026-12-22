# Zvuk u igri

Tiketi: [#900](https://github.com/bagi002/ARMISKOP/issues/900), [#909](https://github.com/bagi002/ARMISKOP/issues/909)

## Prvih pet zvukova

| Zvuk | Kad | Karakter | Trajanje |
| --- | --- | --- | --- |
| Klik | samo glavna radnja | tih mehanički prekidač | do 80 ms |
| Potpis | ugovor, sporazum, ulaganje | pero i pečat | do 600 ms |
| Depeša | stigla je nova stavka | kratak telegraf | do 700 ms |
| Kraj poteza | početak obrade | dubok udar sata | do 1,2 s |
| Objava rata | veliki trenutak | dalek bubanj | do 2,5 s |

Muzika nije dio ovog tiketa. Ambijent mape može biti kasnije, ako se prvih pet pokaže prijatnim i poslije sat vremena igre.

## Podešavanja

- „Zvuk“: 0 do 100, u koracima od 10, početna vrijednost 50.
- Vrijednost 0 znači isključeno. Promjena odmah pusti klik kao probu.
- Oštećen zapis vraća početnu vrijednost.

## Tehnički plan

1. Mali modul `frontend/src/utils/gameSound.js` sa funkcijom `playSound(name)` i Web Audio API-jem.
2. Zvučni sistem se pokreće poslije prvog klika ili tastera, jer pregledač ranije ne dozvoljava zvuk.
3. Datoteke se učitaju poslije ulaska u partiju. Greška u učitavanju ne smije zaustaviti igru.
4. Isti zvuk se ne pušta češće od jednom u 80 ms. Više depeša u potezu daje jedan zvuk.
5. Kartica pregledača u pozadini ne pušta klikove. U Mrežnoj igri smije da javi novi potez.

## Datoteke

Licenca mora dozvoliti objavljivanje u javnom repozitorijumu (CC0 ili vlastiti snimak). Uz datoteke ide `LICENSE.md` sa izvorom svake. Format je `.ogg` ili `.mp3`, mono, ukupno do 300 kB.
