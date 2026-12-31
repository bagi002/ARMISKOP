import { MIN_DEMANDED_GAIN, resolveConcession } from '../../../shared/confederation/concessionGainPolicy.js';
import { effectiveWeaponLimits } from '../../../shared/confederation/weaponLimitPolicy.js';

// Najava promjene odnosa prije čuvanja (REQ-SW-1517); isti račun koristi server.
const CONCESSION_NOTE = 'Ustupak popravlja odnos srazmjerno onome što ustupiš, i kad ga republika nije tražila: 1 za svaki procentni poen manjeg doprinosa, '
  + 'a za prava prema njihovoj težini. Povučen ustupak odnosi koliko je donio, a vraćanje ranije oduzetog ne donosi ništa.';

function describeRelationChange(value) {
  const text = Math.abs(value).toLocaleString('sr-RS');
  if (value > 0) return { text: `+${text}`, tone: 'positive' };
  return value < 0 ? { text: `−${text}`, tone: 'negative' } : { text: '0', tone: 'ui-muted' };
}

// Doprinos je samo dio uslova; prava ostaju ista pa ne utiču na razliku.
function contributionRelationChange(savedPercent, percent, balance) {
  return resolveConcession({ contributionPercent: savedPercent }, { contributionPercent: percent }, { balance }).relationDelta;
}

// Odnos kad KF prihvati traženo; null kad važeća prava nisu poznata.
function acceptedDemandRelation(rights, payload = {}) {
  if (!rights) return null;
  const asked = payload.rules?.weaponLimits;
  // Izostavljen limit ostaje kakav jeste, a null znači bez limita, isto kao pri izvršenju odluke.
  const weaponLimits = asked ? { ...effectiveWeaponLimits(rights), ...asked } : asked === null ? null : rights.weaponLimits;
  const after = { ...rights, ...payload.rules, weaponLimits, contributionPercent: payload.contributionPercent ?? rights.contributionPercent };
  return resolveConcession(rights, after, { balance: rights.concessionBalance, isDemanded: true }).relationDelta;
}

export { CONCESSION_NOTE, MIN_DEMANDED_GAIN, acceptedDemandRelation, contributionRelationChange, describeRelationChange };
