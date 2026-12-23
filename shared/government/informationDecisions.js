import { RIGHTS_ANSWER_KIND } from '../confederation/index.js';
import { OFFER_ANSWER_KIND } from '../diplomacy/index.js';
import { MINISTER_RETIRED_KIND } from './ministerRetirementPolicy.js';

// Depese koje samo obavjestavaju: potvrda ih zatvara, a odgovor se ne ceka (REQ-SW-1401).
const READ_ONLY_KINDS = new Set([RIGHTS_ANSWER_KIND, OFFER_ANSWER_KIND, MINISTER_RETIRED_KIND]);
const BUDGET_ADVICE_KIND = 'confederation_budget_request';

const isReadOnlyDecision = (kind) => READ_ONLY_KINDS.has(kind);
const isInformationDecision = (kind) => isReadOnlyDecision(kind) || kind === BUDGET_ADVICE_KIND;

export { isInformationDecision, isReadOnlyDecision };
