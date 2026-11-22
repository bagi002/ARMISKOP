import {
  EDUCATION_RUN_ORDER, FINANCE_RUN_ORDER, FOREIGN_RUN_ORDER, INTERIOR_AFTER_ORDER, INTERIOR_BEFORE_ORDER
} from '../../../../shared/government/index.js';
import { EDUCATION_HANDLERS } from '../education/educationFocusHandler.js';
import { FINANCE_BUDGET_HANDLERS } from '../finance/financeBudgetHandlers.js';
import { FINANCE_CREDIT_HANDLERS } from '../finance/financeCreditHandlers.js';
import { applyForeignConsent, planConsentPreview } from '../foreign/foreignConsentService.js';
import { FOREIGN_SUPPORT_HANDLERS } from '../foreign/foreignSupportHandlers.js';
import { TREATY_HANDLER } from '../foreign/foreignTreatyHandler.js';
import { UN_HANDLER } from '../foreign/foreignUnHandler.js';
import { INTERIOR_HANDLERS } from '../interior/interiorHandlers.js';
import { createPlayerRightsProposals } from '../confederation/rightsProposePulse.js';
import { applyMemberStanceTurn } from '../confederation/memberStanceScheduleService.js';
import { buildCabinetPreview, runCabinetPhase } from './cabinetRunner.js';

// Ministri finansija, unutrasnjih i spoljnih poslova i usmerenje univerziteta u potezu (REQ-SW-424, REQ-SW-434, REQ-SW-452).
const FINANCE_HANDLERS = Object.freeze({ ...FINANCE_BUDGET_HANDLERS, ...FINANCE_CREDIT_HANDLERS });
const FOREIGN_HANDLERS = Object.freeze({
  'foreign.treaties': TREATY_HANDLER,
  'foreign.un': UN_HANDLER,
  ...FOREIGN_SUPPORT_HANDLERS,
  'foreign.consent': { plan: planConsentPreview, execute: async () => {} }
});

const PHASES = Object.freeze({
  succession: [{ post: 'interior', order: INTERIOR_BEFORE_ORDER, handlers: INTERIOR_HANDLERS }],
  finance: [
    { post: 'finance', order: FINANCE_RUN_ORDER, handlers: FINANCE_HANDLERS },
    { post: 'education', order: EDUCATION_RUN_ORDER, handlers: EDUCATION_HANDLERS }
  ],
  foreign: [
    { post: 'foreign', order: FOREIGN_RUN_ORDER, handlers: FOREIGN_HANDLERS },
    { post: 'interior', order: INTERIOR_AFTER_ORDER, handlers: INTERIOR_HANDLERS }
  ]
});

// phase: 'succession' (prije premijera) | 'finance' (posle budzeta premijera) | 'foreign' (posle rata i mira, pa saglasnost).
async function applyCabinetTurns(simulationId, phase) {
  for (const config of PHASES[phase]) {
    try {
      await runCabinetPhase(simulationId, config);
    } catch (error) {
      console.error(`Funkcija ${config.post} nije odradila potez:`, error);
    }
  }
  if (phase !== 'foreign') return;
  try {
    // Raspored stava AI clanica i godisnji stav KF prije odluka saglasnosti (REQ-SW-670 / REQ-SW-671).
    await applyMemberStanceTurn(simulationId);
  } catch (error) {
    console.error('Raspored stava clanica nije odradjen:', error);
  }
  try {
    await applyForeignConsent(simulationId);
  } catch (error) {
    console.error('Saglasnost ministara spoljnih poslova nije odradjena:', error);
  }
  try {
    await createPlayerRightsProposals(simulationId);
  } catch (error) {
    console.error('Predlozi uslova igrac-clanica nisu kreirani:', error);
  }
}

const PREVIEW_CONFIGS = Object.freeze({
  finance: { post: 'finance', order: FINANCE_RUN_ORDER, handlers: FINANCE_HANDLERS },
  interior: { post: 'interior', order: [...INTERIOR_BEFORE_ORDER, ...INTERIOR_AFTER_ORDER], handlers: INTERIOR_HANDLERS },
  foreign: { post: 'foreign', order: [...FOREIGN_RUN_ORDER, 'foreign.consent'], handlers: FOREIGN_HANDLERS },
  education: { post: 'education', order: EDUCATION_RUN_ORDER, handlers: EDUCATION_HANDLERS }
});

function cabinetPreviewBuilder(post) {
  return (simulationId, stateId) => buildCabinetPreview(simulationId, stateId, PREVIEW_CONFIGS[post]);
}

export { applyCabinetTurns, cabinetPreviewBuilder };
