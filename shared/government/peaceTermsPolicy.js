import { SECESSION_OUTCOMES } from '../confederation/secessionPeacePolicy.js';
import { hasMeaningfulLead } from './occupationLeadPolicy.js';

// Sabloni mirovnih uslova (REQ-SW-438): ponuda premijera i ocjena uslova ponude koja stigne.
const PEACE_TEMPLATES = Object.freeze({
  1: { key: 'ceasefire', label: 'Prekid vatre' },
  2: { key: 'status_quo', label: 'Mir status quo (granice prije rata)' },
  3: { key: 'keep_occupied', label: 'Mir "zadrzi okupirano"' }
});

// Uslovi ponude iz parametara opcije foreign.peaceTerms; bez opcije prekid vatre premijera.
function buildPeaceTerms(params, fallbackCeasefireTurns) {
  if (!params) {
    return {
      template: 'ceasefire',
      ceasefireTurns: fallbackCeasefireTurns,
      reparationsPercent: 0,
      reparationsTurns: 0,
      reparationsPayer: 'sender'
    };
  }
  const template = PEACE_TEMPLATES[params.template]?.key ?? 'ceasefire';
  return {
    template,
    ceasefireTurns: params.ceasefireTurns,
    reparationsPercent: template === 'ceasefire' ? 0 : params.reparationsPercent,
    reparationsTurns: params.reparationsTurns,
    reparationsPayer: 'sender'
  };
}

function describePeaceTerms(terms) {
  const label = Object.values(PEACE_TEMPLATES).find((entry) => entry.key === terms.template)?.label ?? 'Prekid vatre';
  const parts = [SECESSION_OUTCOMES[terms.secessionOutcome] ?? (terms.template === 'ceasefire' ? `${label} na ${terms.ceasefireTurns} poteza` : label)];
  if (terms.reparationsPercent > 0) {
    const verb = terms.reparationsPayer === 'receiver' ? 'trazi reparacije' : 'nudi reparacije';
    parts.push(`${verb} ${terms.reparationsPercent}% bruto prihoda ${terms.reparationsTurns} poteza`);
  }
  return parts.join(', ');
}

// Ocjena primaoca: weHold = celije protivnika koje drzimo, theyHold = nase celije koje drzi protivnik.
// Vraca { verdict: 'favorable' | 'acceptable' | 'reject', reason }; premijer ima konacnu odluku.
function evaluatePeaceTerms(terms, { weHold, theyHold, weLost, exhausted = false }, params) {
  const us = Math.max(0, Number(weHold) || 0);
  const them = Math.max(0, Number(theyHold) || 0);
  // Reparacije koje mi placamo (receiver) nisu nagrada — samo kad stvarno gubimo (REQ-SW-548).
  if (terms.reparationsPercent >= params.acceptReparationsPercent) {
    if (terms.reparationsPayer === 'receiver') {
      if (!weLost) {
        return { verdict: 'reject', reason: `traze da placamo reparacije ${terms.reparationsPercent}% bruto prihoda` };
      }
    } else {
      return { verdict: 'favorable', reason: `nudi reparacije ${terms.reparationsPercent}% bruto prihoda` };
    }
  }
  if (terms.template === 'keep_occupied' && params.rejectKeepOccupied && them > us && !weLost) {
    if (exhausted) {
      return { verdict: 'acceptable', reason: 'iscrpljenost: pristajemo na zadrzavanje okupiranog' };
    }
    return { verdict: 'reject', reason: `"zadrzi okupirano" a protivnik drzi vise (${them} prema ${us} celija)` };
  }
  // Stvarna prednost: odbij prazan prekid vatre i kad je kasa u minusu (REQ-SW-547, REQ-SW-563).
  if (terms.template === 'ceasefire' && hasMeaningfulLead(us, them)) {
    return {
      verdict: 'reject',
      reason: `prekid vatre bez zadrzavanja dok drzimo prednost (${us} prema ${them} celija)`
    };
  }
  if (terms.template === 'status_quo' && them > us) {
    return { verdict: 'favorable', reason: `status quo vraca nase celije (${them})` };
  }
  if (terms.template === 'keep_occupied' && us > them) {
    return { verdict: 'favorable', reason: `zadrzavamo ${us} celija protivnika` };
  }
  return { verdict: 'acceptable', reason: describePeaceTerms(terms) };
}

export { PEACE_TEMPLATES, buildPeaceTerms, describePeaceTerms, evaluatePeaceTerms };
