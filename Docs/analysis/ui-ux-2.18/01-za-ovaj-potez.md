# Jedan spisak „Za ovaj potez“

Tiketi: [#879](https://github.com/bagi002/ARMISKOP/issues/879), [#901](https://github.com/bagi002/ARMISKOP/issues/901), [#930](https://github.com/bagi002/ARMISKOP/issues/930), [#868](https://github.com/bagi002/ARMISKOP/issues/868)

## Cilj

Igrač otvori Središte i za pet sekundi zna šta mora, šta bi trebalo i šta može da uradi. Isti spisak koriste Središte, broj na dugmetu Depeše i provjera prije kraja poteza, pa ne mogu reći različite stvari.

## Izvori

| Izvor | Hitnost | Primjer | Dugme |
| --- | --- | --- | --- |
| Pregovor o nabavci sa rokom u ovom potezu | Ističe sada | M163 VADS, 25 kom, 462.656 EUR | Otvori ponudu |
| Odluka ili diplomatska ponuda sa rokom u ovom potezu | Ističe sada | Predlog saveza ističe | Odgovori |
| Odluka ili ponuda sa kasnijim rokom | Čeka odluku | Republika traži manji doprinos | Odgovori |
| Prazno mjesto u vladi | Čeka odluku | Vlada nema nijednog od 8 ministara | Otvori Vladu |
| Stvarni manjak opreme | Čeka odluku | Fali 32 PVO | Naruči 32 PVO |
| Kasa ide u minus poslije obračuna | Čeka odluku | Kasi Vojska nedostaje 124.189 EUR | Rasporedi |
| Novac koji stoji više od pet poteza troškova | Može bolje | U kasi Vojska 876.765 EUR | Rasporedi |
| Visoka nezaposlenost | Može bolje | Bez posla 17% radne snage | Uloži u fabrike |
| Slobodni inženjeri | Može bolje | 43 inženjera bez posla | Rasporedi |

Pragovi u grupi „Može bolje“ su predlog i treba ih isprobati u partiji.

## Raspored

```text
Za ovaj potez                                   5 stavki
ISTIČE SADA
  Ponuda: M163 VADS, 25 kom              [Otvori ponudu]
  462.656 EUR · poslije ovog poteza propada
ČEKA ODLUKU
  Vlada nema nijednog od 8 ministara       [Otvori Vladu]
  JNA: fali 32 PVO i 4 helikoptera               [Naruči]
MOŽE BOLJE
  Bez posla je 17% radne snage          [Uloži u fabrike]
  U kasi Vojska stoji 876.765 EUR              [Rasporedi]
```

## Oblik stavke

```json
{ "key": "negotiation:812", "source": "negotiation", "urgency": "now",
  "title": "Ponuda: M163 VADS, 25 kom", "detail": "462.656 EUR",
  "deadlineTurn": 27, "stateId": 12, "target": { "type": "negotiation", "id": 812 } }
```

- `key` je stalan, pa sakrivanje i React lista rade pouzdano.
- Server šalje vrstu odredišta i identifikator, a adresu sastavlja prikaz.
- Više istih stavki, npr. šest zahtjeva republika, daje jedan red sa brojem.

## Pravila

- „Može bolje“ pokazuje najviše tri stavke i ne ulazi u broj na Depešama.
- Sakrivena stavka se vraća poslije pet poteza ili kad se stanje pogorša.
- Ako jedan izvor ne odgovori, ostali se prikazuju, a panel kaže šta nije učitano. Tada ne piše „Ništa ne čeka“.

## Redoslijed rada

1. [#868](https://github.com/bagi002/ARMISKOP/issues/868): dodati pregovore o nabavci u postojeći spisak.
2. Napraviti zajednički spisak na serveru sa postojećim izvorima, bez promjene izgleda.
3. Dodati vladu, manjak opreme i kase.
4. Uvesti tri grupe po hitnosti i grupu „Može bolje“.
5. Povezati broj na Depešama i provjeru kraja poteza.
