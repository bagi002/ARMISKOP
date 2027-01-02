import { ensureMultiplayerSchema } from './multiplayerSchema.js';
import { ensureChronicleSchema } from './chronicleSchema.js';
import { ensureStateBudgetSchema } from './stateBudgetSchema.js';
import { ensureGovernmentSchema } from './governmentSchema.js';
import { ensureMinistryDirectiveSchema } from './ministryDirectiveSchema.js';
import { ensureDiplomacySchema } from './diplomacySchema.js';
import { withdrawConfederationOffers } from '../../repositories/diplomacy/confederationOfferWithdrawal.js';
import { ensureArmyBudgetSchema } from './armyBudgetSchema.js';
import { ensureGeneralSchema } from './generalSchema.js';
import { ensurePremierSchema } from './premierSchema.js';
import { ensurePreferredCapitalSchema } from './preferredCapitalSchema.js';
import { ensureConfederationCapitalSchema } from './confederationCapitalSchema.js';
import { ensurePeaceNegotiationSchema } from './peaceNegotiationSchema.js';
import { ensureConfederationRulesSchema } from './confederationRulesSchema.js';
import { ensureNationalGoalSchema } from './nationalGoalSchema.js';
import { ensureStateNameScheduleSchema } from './stateNameScheduleSchema.js';
import { ensureStateColorScheduleSchema } from './stateColorScheduleSchema.js';

// Seme sistema nad drzavom (multiplayer, hronika, budzetske kase, budzeti vojski, vlada, mandati ministara, diplomatija,
// ciljevi generala, profil i budzet premijera, glavni grad konfederacije, nacionalni ciljevi);
// redosled je bitan.
async function ensureStateSystemsSchema(run, all) {
  await ensureMultiplayerSchema(run, all);
  await ensureChronicleSchema(run);
  await ensureStateBudgetSchema(run, all);
  await ensureArmyBudgetSchema(run, all);
  await ensureGovernmentSchema(run, all);
  await ensureMinistryDirectiveSchema(run, all);
  await ensureDiplomacySchema(run);
  // Zatecene ponude izmedju clanice i njene konfederacije (REQ-SW-1541).
  await withdrawConfederationOffers(run);
  await ensureGeneralSchema(run, all);
  await ensurePremierSchema(run, all);
  await ensureConfederationCapitalSchema(run, all);
  await ensurePreferredCapitalSchema(run, all);
  await ensurePeaceNegotiationSchema(run);
  await ensureConfederationRulesSchema(run, all);
  await ensureNationalGoalSchema(run);
  await ensureStateNameScheduleSchema(run, all);
  await ensureStateColorScheduleSchema(run);
}

export { ensureStateSystemsSchema };
