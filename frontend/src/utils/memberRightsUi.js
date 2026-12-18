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
      ? { value: 'Bez ogranicenja', short: 'vojska bez ogranicenja', tone: 'green' }
      : {
        value: `Najvise ${Number(rights.armyLimit).toLocaleString('sr-RS')} vojnika`,
        short: `vojska do ${Number(rights.armyLimit).toLocaleString('sr-RS')}`,
        tone: 'gold'
      };
  const un = !rights.unAllowed
    ? { value: 'Zabranjeno od KF', short: 'UN zabranjen', tone: 'red' }
    : rights.isUnMember
      ? { value: 'Clanica UN', short: 'clanica UN', tone: 'green' }
      : { value: 'Smije traziti clanstvo', short: 'UN dozvoljen', tone: 'green' };
  const contribution = Number(rights.contributionPercent) || 0;
  // Autonomija u spoljnim poslovima (REQ-SW-909): nivo koji KF odobrava republici.
  const foreign = describeForeignAutonomy(rights.foreignAutonomy);
  return [
    {
      key: 'contribution', label: 'Doprinos KF', value: `${contribution}${CONTRIBUTION_BASIS_LABEL}`, short: `doprinos ${contribution}%`,
      tone: contribution >= 75 ? 'red' : contribution >= 40 ? 'gold' : 'neutral'
    },
    { key: 'un', label: 'Clanstvo u UN', ...un },
    { key: 'army', label: 'Sopstvena vojska', ...army },
    { key: 'universities', label: 'Univerziteti', value: describeUniversityControl(rights.universityControl).label, short: describeUniversityControl(rights.universityControl).short, tone: describeUniversityControl(rights.universityControl).tone },
    { key: 'foreign', label: 'Spoljni poslovi', value: foreign.label, short: foreign.short, tone: foreign.tone },
    ...(rights.armyAllowed && rights.weaponLimits ? [{
      key: 'weapons', label: 'Tesko naoruzanje', value: `Najvise: ${describeWeaponLimits(rights.weaponLimits)}`,
      short: describeWeaponLimits(rights.weaponLimits), tone: 'gold'
    }] : [])
  ];
}

export { CONTRIBUTION_BASIS_LABEL, memberRightsRows };
