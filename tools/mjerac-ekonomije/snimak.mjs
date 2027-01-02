// Godišnji snimak partije (REQ-SW-1572, REQ-SW-1575): prihod po izvoru, vojska, inženjeri i posljednji EUR.
import { ucitajDrzave } from './drzave.mjs';
import { snimiInzenjere, snimiTehnologiju } from './inzenjeri.mjs';
import { izmjeriPonude } from './ponude.mjs';
import { IZVORI_PRIHODA } from './registar.mjs';

const izvorKategorije = new Map(IZVORI_PRIHODA.flatMap((izvor) => izvor.kategorije.map((kategorija) => [kategorija, izvor])));
const zbroji = (cilj, kljuc, iznos) => { cilj[kljuc] = (cilj[kljuc] ?? 0) + Number(iznos); };

// Redovni prihod i rashod poteza koji se zatvara nose njegov broj, pa godina ide od poteza t - 4 do t - 1.
async function snimi(igra, simulationId) {
  const { all } = igra.baza;
  const [partija] = await all('SELECT turn_number potez, current_year godina FROM simulations WHERE id = ?;', [simulationId]);
  const prozor = [simulationId, partija.potez - 4, partija.potez - 1];
  const { jedinica, spisak } = await ucitajDrzave(all, simulationId);
  const drzave = new Map(spisak.map((d) => [d.id, { id: d.id, naziv: d.naziv, prihod: {}, ostalo: {}, godisnji: 0, vojniPoeni: 0, trosakVojske: 0 }]));

  for (const red of await all(`SELECT state_id s, category k, SUM(amount) a FROM simulation_state_turn_incomes
      WHERE simulation_id = ? AND turn_number BETWEEN ? AND ? GROUP BY state_id, category;`, prozor)) {
    const drzava = drzave.get(jedinica(red.s));
    if (!drzava) continue;
    const izvor = izvorKategorije.get(red.k);
    zbroji(izvor ? drzava.prihod : drzava.ostalo, izvor?.kljuc ?? red.k, red.a);
    if (izvor?.razvoj) drzava.godisnji += Number(red.a);
  }
  for (const red of await all(`SELECT state_id s, SUM(amount) a FROM simulation_army_turn_expenses
      WHERE simulation_id = ? AND turn_number BETWEEN ? AND ? GROUP BY state_id;`, prozor)) {
    const drzava = drzave.get(jedinica(red.s));
    if (drzava) drzava.trosakVojske += Number(red.a);
  }
  for (const red of await all(`SELECT state_id s, army_points p FROM simulation_state_turn_stats t WHERE simulation_id = ?
      AND turn_number = (SELECT MAX(turn_number) FROM simulation_state_turn_stats WHERE simulation_id = t.simulation_id);`, [simulationId])) {
    // Red konfederacije u statistici već sadrži vojsku članica, pa se redovi članica preskaču.
    const drzava = drzave.get(Number(red.s));
    if (drzava) drzava.vojniPoeni = Number(red.p);
  }

  const inzenjeri = await snimiInzenjere(all, simulationId, jedinica);
  const tehnologija = await snimiTehnologiju(all, simulationId, jedinica);
  const ponude = await izmjeriPonude(igra, simulationId, new Map([...drzave].map(([id, d]) => [id, d.godisnji])));
  for (const [id, drzava] of drzave) {
    drzava.inzenjeri = inzenjeri.get(id) ?? null;
    drzava.tehnologija = tehnologija?.get(id) ?? null;
    drzava.posljednjiEur = ponude.get(id);
  }
  return { potez: partija.potez, godina: partija.godina, imaTehnologije: tehnologija !== null, drzave: [...drzave.values()] };
}

export { snimi };
