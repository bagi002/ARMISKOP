import { normalizeMemberStance } from './memberStancePolicy.js';

// Ulazak clanice u rat KF (REQ-SW-694).
// Civilni rat (otcjepljenje): samo za jaku KF i bez sklonosti nezavisnosti.
// Vanjski rat: ulaze osim ako zele puno nezavisnosti; bas jako → proglasavanje.

const SECESSION_DESIRE_MIN = 60;
const DECLARE_INDEPENDENCE_DESIRE_MIN = 85;
const PRO_KF_BIAS_MIN = 1;

function stanceOf(raw) {
  return normalizeMemberStance(raw).stance ?? normalizeMemberStance({}).stance;
}

function isProStrongConfederation(stance) {
  const value = stanceOf(stance);
  return value.powerBias >= PRO_KF_BIAS_MIN && value.independenceDesire < SECESSION_DESIRE_MIN;
}

function isSecessionThreat(stance) {
  return stanceOf(stance).independenceDesire >= SECESSION_DESIRE_MIN;
}

// warKind: 'civil' | 'external'. isRebel: clanica protiv koje KF ratuje (otcjepljenje).
function resolveMemberWarJoin({ stance, warKind, isRebel = false }) {
  const value = stanceOf(stance);
  if (isRebel) {
    return { action: 'skip', reason: 'Clanica je strana u graduanskom ratu.' };
  }
  if (warKind === 'civil') {
    if (isProStrongConfederation(value)) {
      return { action: 'join', reason: 'Orijentacija za jaku KF, bez sklonosti otcjepljenju.' };
    }
    return { action: 'skip', reason: 'Nije dovoljno odana KF za gradjanski rat.' };
  }
  if (value.independenceDesire >= DECLARE_INDEPENDENCE_DESIRE_MIN) {
    return {
      action: 'declare_independence',
      reason: `Vrlo visoka zelja za nezavisnoscu (${value.independenceDesire}%).`
    };
  }
  if (value.independenceDesire >= SECESSION_DESIRE_MIN) {
    return {
      action: 'skip',
      reason: `Visoka zelja za nezavisnoscu (${value.independenceDesire}%); ne ulazi u vanjski rat KF.`
    };
  }
  return { action: 'join', reason: 'Ulazi u vanjski rat KF.' };
}

export {
  DECLARE_INDEPENDENCE_DESIRE_MIN,
  PRO_KF_BIAS_MIN,
  SECESSION_DESIRE_MIN,
  isProStrongConfederation,
  isSecessionThreat,
  resolveMemberWarJoin
};
