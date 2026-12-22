# Animacije i prelazi

Tiketi: [#902](https://github.com/bagi002/ARMISKOP/issues/902), [#903](https://github.com/bagi002/ARMISKOP/issues/903), [#881](https://github.com/bagi002/ARMISKOP/issues/881), [#890](https://github.com/bagi002/ARMISKOP/issues/890)

Stilovi Komandnog stola danas nemaju nijedan `transition`. Pokret se uvodi u četiri sloja, od najmanjeg do najvećeg, i svaki je zaseban tiket.

## Trajanja

| Token (predlog) | Trajanje | Upotreba |
| --- | --- | --- |
| `--ks-brzo` | 120 ms | dugme, ikonica, polje |
| `--ks-srednje` | 160 ms | kartica, izabrani red, traka |
| `--ks-panel` | 200 ms | fioka, dijalog, meni |
| `--ks-ulaz` | `cubic-bezier(.2, .8, .2, 1)` | ulazak, sa mirnim krajem |

## Sloj 1: osnovno

| Dio | Pokret |
| --- | --- |
| Dugme | boja i ivica za 120 ms; pritisak ostaje 1 px kao sada |
| Kartica modula | akcentna linija klizi do nove kartice za 160 ms |
| Izabrani red | podloga i ivica za 160 ms |
| Meni i dijalog | pojavljivanje i pomak od 8 px za 200 ms; izlaz 120 ms |
| Novi ekran | sadržaj se pojavi za 120 ms, okvir stoji |

```css
[data-ui-style='komanda'] .ui-button {
  transition: border-color var(--ks-brzo), color var(--ks-brzo), box-shadow var(--ks-brzo);
}
```

Prelivi (`background: linear-gradient`) se ne prelivaju glatko u CSS-u. Zato se mijenja ivica, ili providnost sloja iznad dugmeta.

## Sloj 2: promjena podataka

- Kasa se odbroji za najviše 600 ms. Čitač ekrana odmah dobija tačnu vrijednost.
- Promijenjeni red zasvijetli jednom za 800 ms, bojom značenja: zelena je dobro, crvena loše.
- Trake klize do nove vrijednosti za 300 ms.
- Prvo učitavanje se ne animira.

## Sloj 3: mapa

| Trenutak | Pokret |
| --- | --- |
| Jedinica se pomjerila | klizi od stare do nove tačke, do 900 ms |
| Teritorija je osvojena | nova boja se pojavi za 500 ms, pa rub jednom zasvijetli |
| Nova bitka | krug se jednom raširi |
| Bitka u toku | miran puls simbola, period 2 s |

Tehnički plan:

1. Sačuvati položaje jedinica i vlasnike prije učitavanja novog zapisa.
2. Rendereru dodati vrijeme i stanje animacije. Kad animacije nema, i dalje crta samo na promjenu.
3. Nepokretni sloj izgraditi jednom za staro i jednom za novo stanje, pa ih pretopiti.
4. Animirati samo ono što je u kadru. Iznad 200 pomjerenih jedinica odmah prikazati kraj.

Izgled mape se ne mijenja. Reljef i ilustracije ostaju odbijeni.

## Sloj 4: veliki trenuci

Objava rata, mir, nezavisnost, osvojen glavni grad i savez dobijaju puni ekran, najviše jedan po potezu:

```text
              12. APRIL 1952.
         ITALIJA OBJAVLJUJE RAT
  [boja Italije]  ————————  [boja Jugoslavije]
   Odnos −60 · saveznici Italije: Austrija
          [Otvori ratnu sobu]  [Nastavi]
```

Boje strana ulaze sa ivica za 400 ms, zatim naslov. Enter ili klik odmah zatvara.

## Pravila

- Radnja nikad ne čeka animaciju.
- Animiraju se `opacity`, `transform`, boja i ivica, a ne širina, visina ili zamućenje velikih površina.
- `prefers-reduced-motion` već gasi CSS prelaze u `ui-tokens.css`. JavaScript i Canvas moraju sami pitati `isMotionReduced`.
- Opcija „Kretanje“ se ne vraća u Podešavanja, po ranijoj odluci vlasnika.
