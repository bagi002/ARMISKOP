import { describeRightsDemand } from '../../../shared/confederation/index.js';
import { RELATION_DELTAS } from '../../../shared/diplomacy/relationPolicy.js';
import { MIN_DEMANDED_GAIN } from './concessionGainUi.js';
import { formatEur } from './cityEconomyUi.js';
import { STATIC_DECISION_OUTCOMES } from './pendingDecisionStaticOutcomes.js';
import { isReadOnlyDecision } from './pendingDecisionUi.js';

const signed = (value) => (value > 0 ? `+${value}` : `−${Math.abs(value)}`);

function buildRightsDemandOutcomes(decision) {
  const payload = decision.payload ?? {};
  const member = payload.memberName ?? 'Republika';
  const current = payload.currentContributionPercent;
  const requested = payload.contributionPercent;
  const hasContribution = requested !== null && requested !== undefined;
  const hasCurrent = current !== null && current !== undefined;
  const delta = hasContribution && hasCurrent ? Number(requested) - Number(current) : null;
  const rulesText = payload.rules ? describeRightsDemand({ rules: payload.rules }) : '';
  const comparison = [];
  if (hasContribution) {
    comparison.push({
      label: 'Doprinos u kasu KF',
      from: hasCurrent ? `${current}%` : null,
      to: `${requested}%`,
      note: delta !== null && delta !== 0 ? `${signed(delta)} p.p.` : delta === 0 ? 'bez promjene' : ''
    });
  }
  if (rulesText) comparison.push({ label: 'Tražena prava', from: null, to: rulesText, note: '' });

  const acceptPros = [`Odnos sa ${member} raste najmanje +${MIN_DEMANDED_GAIN}, a više što više ustupiš. Smanjuje se želja za izlaskom.`];
  const acceptCons = [];
  if (delta !== null && delta < 0) acceptCons.push(`Manji priliv u budžet KF (${signed(delta)} p.p. od prihoda ${member}).`);
  else if (hasContribution && !hasCurrent) acceptCons.push(`Prihvataš novi doprinos od ${requested}% koji ${member} traži.`);
  if (rulesText) acceptCons.push(`Veća samostalnost ${member} i manja centralna kontrola KF.`);
  if (!acceptCons.length) acceptCons.push('Ustupak smanjuje prostor za kasniji pritisak KF.');

  const rejectPros = [
    hasCurrent ? `Doprinos ostaje ${current}% (pun priliv za budžet KF).` : 'Važeći doprinos ostaje nepromijenjen.',
    'Važeća pravila i stepen kontrole KF ostaju na snazi.'
  ];
  const rejectCons = [
    `Odnos sa ${member} pada (${signed(RELATION_DELTAS.rightsDemandRejected)}) i raste želja za nezavisnošću.`,
    `${member} može u narednom ciklusu pojačati zahtjev ili tražiti izlazak.`
  ];

  return {
    comparison,
    accept: { title: 'Ako prihvatiš', pros: acceptPros, cons: acceptCons },
    reject: { title: 'Ako odbiješ', pros: rejectPros, cons: rejectCons },
    counterNote: `Kontra: sam biraš ${hasContribution ? `doprinos (npr. između ${hasCurrent ? `${current}%` : 'važećeg'} i ${requested}%)` : 'doprinos'}${rulesText ? ' i svako traženo pravo posebno' : ''} kao kompromis za budžet i odnos.`
  };
}

function buildCreditOutcomes(decision) {
  const payload = decision.payload ?? {};
  const comparison = [];
  if (payload.amount !== undefined) {
    comparison.push({
      label: 'Uslovi kredita',
      from: null,
      to: formatEur(payload.amount),
      note: [payload.interestPercent !== undefined ? `kamata ${payload.interestPercent}%` : '', payload.installmentCount ? `${payload.installmentCount} rata` : ''].filter(Boolean).join(' · ')
    });
  }
  const isOffer = decision.kind === 'credit_offer';
  return {
    comparison,
    accept: {
      title: 'Ako prihvatiš',
      pros: [isOffer ? 'Odmah dobijaš likvidna sredstva za budžet i ulaganja.' : 'Isplaćuješ kredit i jačaš odnos sa primaocem.'],
      cons: [isOffer ? 'Uvodiš obavezu otplate rata sa kamatom u narednim potezima.' : 'Sredstva odmah izlaze iz kase uz rizik kašnjenja otplate.']
    },
    reject: {
      title: 'Ako odbiješ',
      pros: [isOffer ? 'Nema novog duga ni tereta rata.' : 'Zadržavaš gotovinu za sopstvene potrebe.'],
      cons: [isOffer ? 'Bez dodatnog kapitala u ovom potezu.' : 'Bez prihoda od kamate i propuštena prilika za bolji odnos.']
    },
    counterNote: null
  };
}

// Uporedne prednosti i mane prihvatanja/odbijanja za dosije depeše (REQ-SW-1343, #849).
function buildDecisionOutcomes(decision) {
  if (!decision || isReadOnlyDecision(decision.kind) || decision.kind === 'confederation_budget_request') return null;
  if (decision.kind === 'confederation_rights_demand') return buildRightsDemandOutcomes(decision);
  if (decision.kind === 'credit_request' || decision.kind === 'credit_offer') return buildCreditOutcomes(decision);
  const preset = STATIC_DECISION_OUTCOMES[decision.kind];
  if (preset) return { comparison: [], ...preset };
  return {
    comparison: [],
    accept: { title: 'Ako prihvatiš', pros: ['Odluka se izvršava pri obračunu sljedećeg poteza.'], cons: ['Preuzimaš trošak ili posljedicu predložene radnje.'] },
    reject: { title: 'Ako odbiješ', pros: ['Trenutno stanje ostaje nepromijenjeno.'], cons: ['Propuštaš predloženu radnju za ovaj potez.'] },
    counterNote: null
  };
}

export { buildDecisionOutcomes };
