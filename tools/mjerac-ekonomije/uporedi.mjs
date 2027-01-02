// Razlika dva stanja koda na istim sjemenima (REQ-SW-1577):
//   node tools/mjerac-ekonomije/uporedi.mjs prije/sazetak.json poslije/sazetak.json
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { mil, tabela } from './ispis.mjs';

const promjena = (prije, poslije) => (prije ? `${poslije >= prije ? '+' : ''}${(((poslije - prije) / prije) * 100).toFixed(1)} %` : '-');
const par = (prije, poslije, oblik) => `${oblik(prije)} → ${oblik(poslije)} (${promjena(prije, poslije)})`;

function uporedi(prije, poslije) {
  if (String(prije.sjemena) !== String(poslije.sjemena) || prije.scenario !== poslije.scenario) {
    throw new Error('Porede se samo mjerenja istog scenarija na istim sjemenima.');
  }
  const ranije = new Map(prije.godine.map((g) => [g.godina, g]));
  const zajednicke = poslije.godine.filter((g) => ranije.has(g.godina));
  if (!zajednicke.length) throw new Error('Mjerenja nemaju zajedničku godinu.');
  const birane = zajednicke.filter((g, i) => g.godina % 10 === 0 || i === zajednicke.length - 1);
  const zadnja = zajednicke.at(-1);
  const prva = ranije.get(zadnja.godina);
  const broj = (v) => String(Math.round(v ?? 0));
  const rast = new Map(prije.rast.map((r) => [r.period, r.svijet]));
  return [
    '## Razlika mjerenja',
    `Prije \`${prije.verzija.slice(0, 10)}\`, poslije \`${poslije.verzija.slice(0, 10)}\`, sjemena ${poslije.sjemena.join(', ')}.`,
    tabela(['Godina', 'Prihod svih država (mil.)', 'Posljednji EUR'], birane.map((g) => [
      g.godina, par(ranije.get(g.godina).zbir.godisnji, g.zbir.godisnji, mil),
      par(ranije.get(g.godina).zbir.eurPonder, g.zbir.eurPonder, (v) => v.toFixed(2))
    ])),
    tabela(['Period', 'Rast prije, % godišnje', 'Rast poslije'], poslije.rast.filter((r) => rast.has(r.period)).map((r) => [r.period, rast.get(r.period), r.svijet])),
    `### Po državi, ${zadnja.godina}`,
    tabela(['Država', 'Prihod (mil.)', 'Posljednji EUR', 'Inženjera', 'Vojni poeni', 'Trošak vojske (mil.)'], Object.entries(zadnja.drzave)
      .filter(([naziv]) => prva.drzave[naziv]).map(([naziv, d]) => {
        const p = prva.drzave[naziv];
        return [naziv, par(p.godisnji, d.godisnji, mil), par(p.posljednjiEur.vrijednost, d.posljednjiEur.vrijednost, (v) => v.toFixed(2)),
          par(p.inzenjeri?.ukupno, d.inzenjeri?.ukupno, broj), par(p.vojniPoeni, d.vojniPoeni, broj), par(p.trosakVojske, d.trosakVojske, mil)];
      }))
  ].join('\n\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [prije, poslije] = process.argv.slice(2);
  if (!prije || !poslije) {
    console.error('Upotreba: node uporedi.mjs prije/sazetak.json poslije/sazetak.json');
    process.exit(1);
  }
  const ucitaj = (putanja) => JSON.parse(fs.readFileSync(putanja, 'utf8'));
  console.log(uporedi(ucitaj(prije), ucitaj(poslije)));
}

export { uporedi };
