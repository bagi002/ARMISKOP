import {
  ensureStateUnEntityFlagSchema,
  ensureUnMembershipEventSchema,
  ensureUnMembershipRequestSchema,
  ensureUnMembershipSchema,
  ensureUnOrganizationSchema
} from './unSchemaMembershipTables.js';
import {
  ensureUnResolutionRevocationSchema,
  ensureUnResolutionRuleSchema,
  ensureUnResolutionSchema
} from './unSchemaResolutionTables.js';
import { migrateLegacyUnResolutionRules } from './unSchemaRuleMigration.js';
import {
  ensureUnBudgetTransferFineSupport,
  ensureUnBudgetTransferSchema,
  ensureUnTreasurySynchronizationSchema
} from './unSchemaTreasuryTables.js';
import { ensureUnImfLoanSchema } from './unImfLoanSchema.js';

async function ensureUnTables(run, all) {
  await ensureStateUnEntityFlagSchema(run, all);
  await ensureUnOrganizationSchema(run);
  await ensureUnMembershipSchema(run);
  await ensureUnMembershipEventSchema(run);
  await ensureUnMembershipRequestSchema(run);
  await ensureUnResolutionSchema(run);
  await ensureUnResolutionRevocationSchema(run, all);
  await ensureUnResolutionRuleSchema(run);
  await migrateLegacyUnResolutionRules(run, all);
  await ensureUnBudgetTransferSchema(run);
  await ensureUnBudgetTransferFineSupport(run, all);
  await ensureUnImfLoanSchema(run, all);
  await ensureUnTreasurySynchronizationSchema(run);
}

export { ensureUnTables };
