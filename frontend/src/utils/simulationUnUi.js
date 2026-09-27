import { validateResolutionDraft } from './simulationUnDraftValidation';
import {
  categoryLabelByValue,
  categoryOptions,
  formatUnEntityOptionLabel,
  formatUnInGameDate,
  formatUnLimitLabel,
  resolveUnEntityTypeLabel,
  resolveUnMajorityVoteThreshold,
  resolveUnMembershipEventLabel,
  resolveUnMembershipStatusLabel,
  resolveUnResolutionStatusLabel,
  resolveUnResolutionStatusTone
} from './simulationUnPresentationUi';
import {
  buildResolutionRulesPayload,
  createDefaultResolutionDraft,
  describeUnRule,
  isRuleFreeResolutionType,
  setResolutionType,
  setClauseValue,
  toggleClauseType,
  unClauseGroups,
  unRuleTypeCatalog
} from './simulationUnRuleUi';
import { describeWarMandate, describeWarMandateDraft } from './simulationUnWarMandateUi';

function validateUnTransferDraft(draft) {
  if (!draft.fromStateId) {
    return 'Clanica koja salje transfer je obavezna.';
  }

  const amount = Number(draft.amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    return 'Iznos transfera mora biti pozitivan broj.';
  }

  return '';
}

function validateUnArmyDraft(draft) {
  if (!draft.name?.trim()) {
    return 'Naziv UN vojske je obavezan.';
  }

  return '';
}

function validateUnImfLoanDraft(draft) {
  if (!draft.toStateId) {
    return 'Ciljna clanica za MMF kredit je obavezna.';
  }

  if (!draft.resolutionId) {
    return 'Usvojena rezolucija za MMF kredit je obavezna.';
  }

  const principalAmount = Number(draft.principalAmount);

  if (!Number.isFinite(principalAmount) || principalAmount <= 0) {
    return 'Glavnica MMF kredita mora biti pozitivan broj.';
  }

  const interestPercent = Number(draft.interestPercent);

  if (!Number.isFinite(interestPercent) || interestPercent < 0) {
    return 'Kamatna stopa MMF kredita mora biti broj veci ili jednak 0.';
  }

  const installmentCount = Number(draft.installmentCount);

  if (!Number.isInteger(installmentCount) || installmentCount <= 0) {
    return 'Broj rata MMF kredita mora biti pozitivan ceo broj.';
  }

  return '';
}

export {
  buildResolutionRulesPayload,
  categoryLabelByValue,
  categoryOptions,
  createDefaultResolutionDraft,
  describeUnRule,
  describeWarMandate,
  describeWarMandateDraft,
  formatUnEntityOptionLabel,
  isRuleFreeResolutionType,
  formatUnInGameDate,
  formatUnLimitLabel,
  resolveUnEntityTypeLabel,
  resolveUnMajorityVoteThreshold,
  resolveUnMembershipEventLabel,
  resolveUnMembershipStatusLabel,
  resolveUnResolutionStatusLabel,
  resolveUnResolutionStatusTone,
  setResolutionType,
  setClauseValue,
  toggleClauseType,
  unClauseGroups,
  unRuleTypeCatalog,
  validateResolutionDraft,
  validateUnArmyDraft,
  validateUnImfLoanDraft,
  validateUnTransferDraft
};
