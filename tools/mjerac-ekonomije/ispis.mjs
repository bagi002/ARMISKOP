// Izvještaj u Markdown tabelama (REQ-SW-1572, REQ-SW-1575).
import { GODINE_EUR, IZVORI_PRIHODA, VRSTE_MJESTA } from './registar.mjs';

const mil = (eur) => ((eur ?? 0) / 1e6).toFixed(2);
const tabela = (glava, redovi) => [`| ${glava.join(' | ')} |`, `|${glava.map(() => '---').join('|')}|`, ...redovi.map((r) => `| ${r.join(' | ')} |`)].join('\n');

// Godine iz analize koje su odigrane, uz posljednju.
function izabraneGodine(godine) {
  const posljednja = godine.at(-1)?.godina;
  return godine.filter((g) => GODINE_EUR.includes(g.godina) || g.godina === posljednja);
}

function prihodi(godina) {
  const izvori = IZVORI_PRIHODA.filter((izvor) => izvor.razvoj || izvor.kljuc === 'teritorija');
  return tabela(['Država', ...izvori.map((i) => i.naziv), 'Godišnji prihod'], Object.entries(godina.drzave)
    .map(([naziv, d]) => [naziv, ...izvori.map((i) => mil(d.prihod?.[i.kljuc])), mil(d.godisnji)]));
}

function inzenjeri(godina) {
  const drzave = Object.entries(godina.drzave).filter(([, d]) => d.inzenjeri);
  const vrste = VRSTE_MJESTA.filter((v) => drzave.some(([, d]) => d.inzenjeri.mjesta?.[v.kljuc] !== undefined));
  const slobodna = (d) => vrste.map((v) => (d.inzenjeri.slobodna?.[v.kljuc] === undefined ? null : `${v.naziv} ${d.inzenjeri.slobodna[v.kljuc]}`))
    .filter(Boolean).join(', ') || 'bez limita';
  return tabela(['Država', 'Inženjera', ...vrste.map((v) => v.naziv), 'Bez posla', 'Prosječan nivo', 'Slobodna mjesta', 'Fabrike sa / bez inženjera'],
    drzave.map(([naziv, { inzenjeri: i }]) => [naziv, Math.round(i.ukupno), ...vrste.map((v) => Math.round(i.mjesta?.[v.kljuc] ?? 0)),
      Math.round(i.nezaposleni), i.ukupno ? (i.zbirNivoa / i.ukupno).toFixed(1) : '0', slobodna({ inzenjeri: i }),
      `${Math.round(i.fabrikeSa)} / ${Math.round(i.fabrikeBez)}`]));
}

function tehnologija(godina) {
  if (!godina.imaTehnologije) return 'Tehnologije i istraživača još nema u igri.';
  return tabela(['Država', 'Nivo po grani', 'Istraživača'], Object.entries(godina.drzave).map(([naziv, d]) => [
    naziv, Object.entries(d.tehnologija ?? {}).map(([grana, nivo]) => `${grana} ${nivo}`).join(', ') || '0',
    Math.round(d.inzenjeri?.mjesta?.centar ?? 0)
  ]));
}

function ispisi(s) {
  const dijelovi = [
    `## Mjerač ekonomije`,
    `Kod \`${s.verzija.slice(0, 10)}\`, scenario ${s.scenario}, sjemena ${s.sjemena.join(', ')}, odigrano ${s.potezi} poteza. Iznosi su u milionima EUR.`,
    ...(s.prekidi.length ? [`**Prekinute partije:** ${s.prekidi.map((p) => `sjeme ${p.sjeme} na potezu ${p.potez} (${p.razlog})`).join('; ')}`] : []),
    ...(s.greske ? [`**Grešaka u AI fazama:** ${s.greske}`] : [])
  ];
  if (!s.godine.length) return [...dijelovi, 'Nema nijedne pune godine.'].join('\n\n');
  dijelovi.push('### Posljednji EUR i ukupan prihod', tabela(['Godina', 'Prihod svih država', 'Posljednji EUR (ponderisan prihodom)', 'Običan prosjek država', 'Isplativo od prihoda'],
    izabraneGodine(s.godine).map((g) => [g.godina, mil(g.zbir.godisnji), g.zbir.eurPonder.toFixed(2), g.zbir.eurProsjek.toFixed(2), `${Math.round(g.zbir.isplativUdio * 100)} %`])));
  const nazivi = Object.keys(s.godine.at(-1).drzave);
  if (s.rast.length) {
    dijelovi.push('### Rast prihoda, % godišnje', tabela(['Period', 'Sve države', ...nazivi], s.rast.map((r) => [r.period, r.svijet ?? '-', ...nazivi.map((n) => r.drzave[n] ?? '-')])));
  }
  dijelovi.push('### Godišnji prihod po državi', tabela(['Godina', ...nazivi], izabraneGodine(s.godine).map((g) => [g.godina, ...nazivi.map((n) => mil(g.drzave[n]?.godisnji))])));
  const zadnja = s.godine.at(-1);
  dijelovi.push(`### Prihod po izvoru, ${zadnja.godina}`, prihodi(zadnja));
  dijelovi.push(`### Inženjeri, ${zadnja.godina}`, inzenjeri(zadnja));
  dijelovi.push(`### Tehnologija, ${zadnja.godina}`, tehnologija(zadnja));
  dijelovi.push(`### Vojska, ${zadnja.godina}`, tabela(['Država', 'Vojni poeni', 'Godišnji trošak vojske', 'Posljednji EUR'],
    Object.entries(zadnja.drzave).map(([naziv, d]) => [naziv, Math.round(d.vojniPoeni), mil(d.trosakVojske), d.posljednjiEur.vrijednost.toFixed(2)])));
  return dijelovi.join('\n\n');
}

export { ispisi, mil, tabela };
