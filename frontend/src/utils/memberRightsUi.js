import { describeWeaponLimits } from '../../../shared/confederation/weaponLimitPolicy.js';
import { describeUniversityControl } from '../../../shared/confederation/universityControlPolicy.js';
import { describeForeignAutonomy } from '../../../shared/confederation/foreignAutonomyPolicy.js';

// Ogranicenja KF prema clanici kao redovi sa tonom (REQ-SW-646, REQ-SW-722): koristi kartica Prava i lista svih clanica.
// rights: { contributionPercent, unAllowed, armyAllowed, armyLimit, isUnMember }.
const CONTRIBUTION_BASIS_LABEL = '% bruto prihoda poteza';
function memberRightsRows(rights) {
  if (!rights) return [];
  const army = !rights.armyAllowed
    ? { value: 'Zabranjena', short: 'vojska zabranjena', tone: 'red' }
    : rights.armyLimit == null
      ? { value: 'Bez ograničenja', short: 'vojska bez ograničenja', tone: 'green' }
      : {
        value: `Najviše ${Number(rights.armyLimit).toLocaleString('sr-RS')} vojnika`,
        short: `vojska do ${Number(rights.armyLimit).toLocaleString('sr-RS')}`,
        tone: 'gold'
      };
  const un = !rights.unAllowed
    ? { value: 'Zabranjeno od KF', short: 'UN zabranjen', tone: 'red' }
    : rights.isUnMember
      ? { value: 'Članica UN', short: 'članica UN', tone: 'green' }
      : { value: 'Smije tražiti članstvo', short: 'UN dozvoljen', tone: 'green' };
  const contribution = Number(rights.contributionPercent) || 0;
  // Autonomija u spoljnim poslovima (REQ-SW-909): nivo koji KF odobrava republici.
  const foreign = describeForeignAutonomy(rights.foreignAutonomy);
  return [
    {
      key: 'contribution', label: 'Doprinos KF', value: `${contribution}${CONTRIBUTION_BASIS_LABEL}`, short: `doprinos ${contribution}%`,
      tone: contribution >= 75 ? 'red' : contribution >= 40 ? 'gold' : 'neutral'
    },
    { key: 'un', label: 'Članstvo u UN', ...un },
    { key: 'army', label: 'Sopstvena vojska', ...army },
    { key: 'universities', label: 'Univerziteti', value: describeUniversityControl(rights.universityControl).label, short: describeUniversityControl(rights.universityControl).short, tone: describeUniversityControl(rights.universityControl).tone },
    { key: 'foreign', label: 'Spoljni poslovi', value: foreign.label, short: foreign.short, tone: foreign.tone },
    ...(rights.armyAllowed && rights.weaponLimits ? [{
      key: 'weapons', label: 'Teško naoružanje', value: `Najviše: ${describeWeaponLimits(rights.weaponLimits)}`,
      short: describeWeaponLimits(rights.weaponLimits), tone: 'gold'
    }] : [])
  ];
}

const formatPercent = (value) => `${Number(value).toLocaleString('sr-RS', { maximumFractionDigits: 1 })}%`;

// Pregled ponude KF u predlogu igrača-članice (REQ-SW-1312): koliko KF sada prihvata i šta tada daje.
// suggestedPercent je doprinos koji forma unaprijed upisuje; bez pregleda (stariji predlog) ostaje trenutni.
function describeOfferPreview(preview, currentPercent) {
  if (!preview) return { text: null, suggestedPercent: currentPercent, canConcede: null };
  if (preview.maxCut > 0) {
    return {
      text: `KF sada prihvata smanjenje doprinosa do ${preview.maxCut} p.p.: ako tražiš ${formatPercent(preview.askPercent)}, `
        + `daje ${formatPercent(preview.offeredPercent)}. Ako KF ponudi manje od pola traženog, zahtjev se računa kao odbijanje; `
        + 'zato veći zahtjev ili nova vojska u istom predlogu obično prolaze lošije.',
      suggestedPercent: preview.askPercent,
      canConcede: true
    };
  }
  return {
    text: `KF sada ne bi popustio ni za 1 p.p. (${preview.reason}). Spremnost KF raste sa boljim odnosom, snagom republike i njenom težnjom ka samostalnosti.`,
    suggestedPercent: currentPercent,
    canConcede: false
  };
}

export { CONTRIBUTION_BASIS_LABEL, describeOfferPreview, memberRightsRows };
