import { formatEur } from './cityEconomyUi.js';

// Smjernice u prozoru ministra (REQ-SW-1422): grupa po poslu, naziv i jedna rečenica šta smjernica radi.
// Redoslijed ovdje je i redoslijed na ekranu; pun opis i parametri ostaju iz registra mandata.
const DIRECTIVE_BRIEFS = Object.freeze({
  'premier.appoint': ['Vlada i budžet', 'Imenovanje ministara', 'Popunjava prazna ministarstva i mijenja slabe ministre.'],
  'premier.budget': ['Vlada i budžet', 'Budžet vlade', 'Dijeli prihod po kasama prema prijedlozima ministara.'],
  'premier.strategy': ['Vlada i budžet', 'Strateški profil', 'U ratu prelazi na militaristički profil, a u dugom miru vraća stari.'],
  'premier.tuneMinisters': ['Vlada i budžet', 'Podešava smjernice ministara', 'Prilagođava uključene smjernice ministara profilu države.'],
  'premier.war': ['Rat i mir', 'Prijedlog objave rata', 'Prati napetost sa susjedima i predlaže rat kada je povoljan.'],
  'premier.peace': ['Rat i mir', 'Traženje i prihvatanje mira', 'Nudi mir kada je rat izgubljen, dobijen ili predugo traje.'],
  'industry.invest': ['Ulaganja', 'Ulaganje u fabrike i kompanije', 'Troši kasu Industrija na fabrike i razvojne kompanije po tvojim ciljevima.'],
  'infrastructure.build': ['Ulaganja', 'Ulaganje u infrastrukturu', 'Troši kasu Infrastruktura na gradove po tvojim ciljevima.'],
  'education.invest': ['Univerziteti', 'Ulaganje u univerzitete i centre', 'Troši kasu Obrazovanje na univerzitete i naučne centre; granu centara tada bira vlada.'],
  'education.focus': ['Univerziteti', 'Usmjerenje univerziteta', 'Usmjerava studije na vještine koje fale fabrikama i struke koje fale naučnim centrima.'],
  'defense.createArmy': ['Vojske i generali', 'Pravljenje vojske', 'Pravi novu vojsku kada država nema nijednu ili front nije pokriven.'],
  'defense.armyBalance': ['Vojske i generali', 'Raspored jedinica između vojski', 'Prebacuje slobodne jedinice u vojsku koja ih ima premalo.'],
  'defense.generals': ['Vojske i generali', 'Generali i ciljevi', 'Uključuje generale i daje im ciljeve iz ratova.'],
  'defense.reform': ['Vojske i generali', 'Reforma vojske', 'Rasformira slabe jedinice, prodaje zastarjelo i uređuje vojsku po dobu.'],
  'defense.armyBudgets': ['Novac i baze', 'Raspodjela budžeta vojski', 'Dijeli kasu Vojska po zahtjevima vojski.'],
  'defense.airBases': ['Novac i baze', 'Vazduhoplovne baze', 'Gradi bazu gdje granica nije pokrivena avijacijom.'],
  'finance.forecast': ['Kase', 'Prognoza priliva', 'Procjenjuje prihod iz prosjeka zadnjih poteza.'],
  'finance.transfers': ['Kase', 'Hitni prenos između kasa', 'Pokriva manjak jedne kase viškom druge.'],
  'finance.borrow': ['Krediti', 'Uzimanje kredita', 'Traži kredit kada kase ne pokrivaju obaveze.'],
  'finance.repay': ['Krediti', 'Prijevremena otplata', 'Viškom otplaćuje dug sa najvećom kamatom.'],
  'finance.lend': ['Krediti', 'Davanje kredita', 'Viškom nudi kredit prijateljskoj državi kojoj fali novca.'],
  'interior.successor': ['Vlada', 'Izbor premijera', 'Imenuje premijera kada ga država nema.'],
  'interior.occupied': ['Teritorija i otpor', 'Okupirani gradovi', 'Određuje u koje okupirane gradove ministri ulažu.'],
  'interior.uprising': ['Teritorija i otpor', 'Ustanak vlade u egzilu', 'Sprema gerilu i pokreće ustanak kada je procjena povoljna.'],
  'foreign.treaties': ['Sporazumi i pomoć', 'Sporazumi i ultimatumi', 'Odgovara na ponude i ultimatume i predlaže sporazume.'],
  'foreign.consent': ['Sporazumi i pomoć', 'Saglasnost na zahtjeve', 'Odgovara na poziv u rat, kredite i pristup konfederaciji.'],
  'foreign.grants': ['Sporazumi i pomoć', 'Grantovi', 'Viškom spoljne kase popravlja odnos sa susjedom.'],
  'foreign.peaceTerms': ['Rat i mir', 'Uslovi mira', 'Određuje šta nudimo i šta prihvatamo u miru.'],
  'foreign.un': ['UN i konfederacija', 'UN politika', 'Vodi članstvo, glasanje i prijedloge u UN.'],
  'foreign.confederation': ['UN i konfederacija', 'Konfederacija', 'Traži pristup konfederaciji ili proglašava nezavisnost.']
});
const OTHER_GROUP = 'Ostale smjernice';

function describeDirectiveBrief(option) {
  const [group, label, brief] = DIRECTIVE_BRIEFS[option.key] ?? [OTHER_GROUP, option.label, option.summary];
  return { group, label, brief };
}

// Grupe po redoslijedu iz tabele; smjernica koje nema u tabeli ide na kraj.
function groupDirectives(options = []) {
  const order = Object.keys(DIRECTIVE_BRIEFS);
  const rank = ({ key }) => (order.includes(key) ? order.indexOf(key) : order.length);
  const groups = new Map();
  for (const option of [...options].sort((left, right) => rank(left) - rank(right))) {
    const { group } = describeDirectiveBrief(option);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(option);
  }
  return [...groups].map(([label, items]) => ({ label, items }));
}

function countActions(count) {
  const tens = count % 100;
  const ones = count % 10;
  if (ones === 1 && tens !== 11) return `${count} radnja`;
  return `${count} ${ones >= 2 && ones <= 4 && (tens < 12 || tens > 14) ? 'radnje' : 'radnji'}`;
}

function describeWork(plan) {
  const count = plan.actions?.length ?? 0;
  if (!count) return 'ništa';
  return `${countActions(count)}${plan.spent > 0 ? `, ${formatEur(plan.spent)}` : ''}`;
}

// Šta je smjernica uradila i šta planira, u jednom redu spiska. `plan` je procjena iz uređivača ulaganja, kada server nema svoju.
function describeDirectiveWork(option, plan = null) {
  const next = option.preview ?? plan;
  return {
    done: option.lastReport ? `Potez ${option.lastReport.turnNumber}: ${describeWork(option.lastReport)}` : 'Još nije radila',
    planned: next ? `Sljedeći: ${describeWork(next)}` : null
  };
}

export { DIRECTIVE_BRIEFS, describeDirectiveBrief, describeDirectiveWork, groupDirectives };
