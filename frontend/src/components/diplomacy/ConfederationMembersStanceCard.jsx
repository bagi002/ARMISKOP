import { Link } from 'react-router-dom';
import { describeSeats } from '../../../../shared/confederation/index.js';
import {
  describeControl,
  describeLeverageEffects,
  describeLeverageMode,
  describeStrength,
  describeStrengthFactors,
  signed
} from '../../utils/memberStanceUi';
import { memberRightsRows } from '../../utils/memberRightsUi';
import { Chip, FillBar } from '../ui';
import DashCard from '../state/DashCard';
import MemberStanceGauges from './MemberStanceGauges';

// Stav svih clanica konfederacije (REQ-SW-673): red po clanici — ime, oba faktora, snaga, odnos, stav KF
// i ogranicenja koja KF namece clanici (doprinos, UN, vojska; REQ-SW-722).
function MemberStanceRow({ simulationId, member, isCurrent }) {
  const control = describeControl(member);
  const strength = describeStrength(member.strength);
  const mode = describeLeverageMode(member.leverageMode);
  return (
    <li className={`stance-member${isCurrent ? ' is-current' : ''}`}>
      <div className="stance-member-name">
        <Link to={`/simulations/${simulationId}/states/${member.stateId}?tab=relations&panel=confederation`}>
          {member.name}
        </Link>
        <span className="stance-member-chips">
          {control ? <Chip tone={control.tone} title={control.hint}>{control.label}</Chip> : null}
          {member.stanceLocked ? <Chip tone="neutral" title="Stav se ne mijenja dok je clanica">Stalan stav</Chip> : null}
          {member.seats ? <Chip tone="neutral" title="Broj glasova u konfederaciji prema snazi clanice">{describeSeats(member.seats)}</Chip> : null}
          {member.veto ? (
            <Chip tone={member.veto.available ? 'green' : 'neutral'}
              title="Svaka republika jednom u dvije godine moze vetom oboriti jednu odluku konfederacije">
              {member.veto.available ? 'Veto raspoloziv' : `Veto od poteza ${member.veto.availableFromTurn}`}
            </Chip>
          ) : null}
          {isCurrent ? <Chip tone="gold">Ova drzava</Chip> : null}
        </span>
      </div>
      <MemberStanceGauges powerBias={member.powerBias} independenceDesire={member.independenceDesire} compact />
      <dl className="stance-member-facts">
        <div title={describeStrengthFactors(member) || 'Stanovnistvo, vojnici, prihod, teritorija, BDP i univerziteti prema ostalim clanicama'}>
          <dt>Snaga</dt>
          <dd>
            <span>{member.strength} <small>{strength.label}</small></span>
            <FillBar ratio={member.strength / 100} label="Snaga clanice" className="stance-strength-bar" />
          </dd>
        </div>
        <div>
          <dt>Odnos ka KF</dt>
          <dd className={member.relationToConfederation < 0 ? 'tone-text-red' : 'tone-text-green'}>
            {signed(member.relationToConfederation)}
          </dd>
        </div>
        <div title={describeLeverageEffects(member)}>
          <dt>Stav KF</dt>
          <dd className={`stance-mode tone-text-${mode.tone}`}>{mode.label}</dd>
        </div>
      </dl>
      {member.rights ? (
        <ul className="stance-member-rights" aria-label={`Ogranicenja KF prema ${member.name}`}>
          {memberRightsRows(member.rights).map((row) => (
            <li key={row.key} className={`tone-text-${row.tone}`} title={`${row.label}: ${row.value}`}>{row.short}</li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function ConfederationMembersStanceCard({ simulationId, stateId, record, title = 'Stav clanica' }) {
  if (!record?.members?.length) return null;
  const separatists = record.members.filter((member) => member.independenceDesire >= 70).length;
  return (
    <DashCard
      title={title}
      meta={`${record.members.length} clanica · ${separatists} separatistickih · ${record.year}`}
      className="confederation-members-stance-card"
    >
      <p className="stance-intro">
        Poredano od najvece sklonosti odcjepljenju. Jaka separatisticka clanica dobija ustupke i mir,
        slaba separatisticka cvrst stav, slaba lojalna stroza prava.
      </p>
      <ul className="stance-member-list">
        {record.members.map((member) => (
          <MemberStanceRow key={member.stateId} simulationId={simulationId} member={member}
            isCurrent={Number(member.stateId) === Number(stateId)} />
        ))}
      </ul>
    </DashCard>
  );
}

export default ConfederationMembersStanceCard;
