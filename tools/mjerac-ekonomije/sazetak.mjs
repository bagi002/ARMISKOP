// Sažetak više sjemena (REQ-SW-1572, REQ-SW-1574): prosjek po državi i godini, rast po periodima i posljednji EUR.
import { PERIODI } from './registar.mjs';

const prosjek = (brojevi) => brojevi.reduce((a, b) => a + b, 0) / brojevi.length;
const zaokruzi = (broj, mjesta = 2) => Math.round(broj * 10 ** mjesta) / 10 ** mjesta;

// Prosjek istih polja više objekata; polja kojih negdje nema računaju se kao nula.
function prosjekPolja(objekti) {
  const prisutni = objekti.filter(Boolean);
  if (!prisutni.length) return null;
  const kljucevi = [...new Set(prisutni.flatMap((o) => Object.keys(o)))];
  return Object.fromEntries(kljucevi.map((kljuc) => {
    const vrijednosti = prisutni.map((o) => o[kljuc] ?? 0);
    const prvi = prisutni.find((o) => o[kljuc] !== undefined)[kljuc];
    return [kljuc, typeof prvi === 'object' && prvi ? prosjekPolja(vrijednosti.filter(Boolean)) ?? {} : zaokruzi(prosjek(vrijednosti))];
  }));
}

// Zbirni red godine: svijet = sve države; posljednji EUR kao običan prosjek država i ponderisan prihodom.
function zbirGodine(sve) {
  // Država bez prihoda (npr. vlada u egzilu) nema šta da uloži, pa ne ulazi u prosjek.
  const drzave = sve.filter((d) => d.godisnji > 0);
  const godisnji = drzave.reduce((a, d) => a + d.godisnji, 0);
  return {
    godisnji,
    eurProsjek: zaokruzi(prosjek(drzave.map((d) => d.posljednjiEur.vrijednost)), 3),
    eurPonder: zaokruzi(drzave.reduce((a, d) => a + d.posljednjiEur.vrijednost * d.godisnji, 0) / (godisnji || 1), 3),
    isplativUdio: zaokruzi(prosjek(drzave.map((d) => d.posljednjiEur.isplativUdio)), 3)
  };
}

const godisnjiRast = (od, doo, godina) => (od > 0 && doo > 0 ? zaokruzi(((doo / od) ** (1 / godina) - 1) * 100, 1) : null);

// Rast prihoda u % godišnje; period koji partija nije odigrala se izostavlja.
function rastPoPeriodima(godine) {
  const po = new Map(godine.map((g) => [g.godina, g]));
  return PERIODI.filter(([od, doo]) => po.has(od) && po.has(doo)).map(([od, doo]) => {
    const drzave = Object.fromEntries(Object.keys(po.get(doo).drzave).map((naziv) => [
      naziv, godisnjiRast(po.get(od).drzave[naziv]?.godisnji, po.get(doo).drzave[naziv].godisnji, doo - od)
    ]));
    return { period: `${od}-${doo}`, svijet: godisnjiRast(po.get(od).zbir.godisnji, po.get(doo).zbir.godisnji, doo - od), drzave };
  });
}

// Država kroz godine mijenja ime (npr. FNR pa SFR), pa se vodi pod imenom s početka.
function stalnaImena({ snimci, ...partija }) {
  const imena = new Map();
  snimci.flatMap((s) => s.drzave).forEach((d) => { if (!imena.has(d.id)) imena.set(d.id, d.naziv); });
  return { ...partija, snimci: snimci.map((s) => ({ ...s, drzave: s.drzave.map((d) => ({ ...d, naziv: imena.get(d.id) })) })) };
}

// partije = sadržaj stanje.json fajlova. Godina ulazi samo ako su je odigrala sva sjemena.
function sazmi(procitane) {
  const partije = procitane.map(stalnaImena);
  const zajednicke = partije.map((p) => new Set(p.snimci.map((s) => s.godina)))
    .reduce((a, b) => new Set([...a].filter((godina) => b.has(godina))));
  const godine = [...zajednicke].sort((a, b) => a - b).map((godina) => {
    const snimci = partije.map((p) => p.snimci.find((s) => s.godina === godina));
    const nazivi = [...new Set(snimci.flatMap((s) => s.drzave.map((d) => d.naziv)))];
    const drzave = Object.fromEntries(nazivi.map((naziv) => {
      const redovi = snimci.map((s) => s.drzave.find((d) => d.naziv === naziv)).filter(Boolean);
      return [naziv, prosjekPolja(redovi.map(({ naziv: _, id: __, ...ostalo }) => ostalo))];
    }));
    const zbirovi = snimci.map((s) => zbirGodine(s.drzave));
    return { godina, zbir: prosjekPolja(zbirovi), drzave, imaTehnologije: snimci.some((s) => s.imaTehnologije) };
  });
  return {
    verzija: partije[0].verzija, scenario: partije[0].scenario, sjemena: partije.map((p) => p.sjeme),
    potezi: Math.min(...partije.map((p) => p.potez)), greske: partije.reduce((a, p) => a + p.greske, 0),
    prekidi: partije.filter((p) => p.prekid).map((p) => ({ sjeme: p.sjeme, ...p.prekid })),
    godine, rast: rastPoPeriodima(godine)
  };
}

export { sazmi };
