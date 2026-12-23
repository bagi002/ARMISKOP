import { confederationDeskPath } from '../../../utils/confederationDeskUi';
import { describeControl, describeDesire, describeLeverageMode, signed } from '../../../utils/memberStanceUi';
import MemberRightsList from '../../diplomacy/confederation/MemberRightsList';
import { DossierSection } from '../../komanda';
import { GameButton } from '../../ui';

// Republika iz naše konfederacije (REQ-SW-1391): umjesto ambasade, koju članice međusobno ne grade, stoje njeni uslovi i stav.
function ForeignMemberSection({ simulationId, stateId, member, link }) {
  if (!member) return null;
  const facts = [
    ['Odnos prema konfederaciji', signed(member.relationToConfederation)],
    ['Snaga među članicama', member.strength],
    ['Želja za nezavisnošću', `${member.independenceDesire}% · ${describeDesire(member.independenceDesire).label.toLowerCase()}`],
    ['Stav konfederacije', describeLeverageMode(member.leverageMode).label],
    ['Vodi je', describeControl(member).label.toLowerCase()]
  ];
  return (
    <div className="ks-pair ks-foreign-member">
      <DossierSection title="Uslovi u konfederaciji">
        {member.rights ? <MemberRightsList membership={member.rights} /> : <p className="ks-tone-quiet">Uslovi nisu poznati.</p>}
      </DossierSection>
      <DossierSection title="Položaj republike">
        <ul className="ks-list">{facts.map(([label, value]) => <li key={label}><span>{label}</span><b>{value}</b></li>)}</ul>
        <p>
          <GameButton size="small" to={confederationDeskPath(simulationId, stateId, 'members', link === 'member' ? member.stateId : null)}>
            {link === 'member' ? 'Uslovi i zahtjevi ove članice' : 'Naša prava i članice'}
          </GameButton>
        </p>
      </DossierSection>
    </div>
  );
}

export default ForeignMemberSection;
