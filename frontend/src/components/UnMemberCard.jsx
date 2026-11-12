import UnAvatar from './UnAvatar';
import UnConfirmAction from './UnConfirmAction';
import UnEntityBadge from './UnEntityBadge';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { formatUnInGameDate } from '../utils/simulationUnUi';
import { listRestrictionChips } from '../utils/unMembersUi';
import { useMultiplayer } from '../context/MultiplayerContext';

// Kartica clanice (REQ-SW-208): stanje na prvi pogled, ogranicenja kao oznake, akcije clanstva u podnozju.
function UnMemberCard({ member, complianceRow, isBusy, onEndMembership }) {
  const violationCount = complianceRow?.violationCount ?? 0;
  const restrictionChips = listRestrictionChips(complianceRow);
  const { ownsState } = useMultiplayer();
  const stats = [
    { label: 'Budzet', value: formatRoundedCurrency(member.budget) },
    { label: 'Teritorije', value: Number(member.territories ?? 0).toLocaleString('sr-RS') },
    { label: 'Poeni vojski', value: Number(complianceRow?.armyPoints ?? 0).toLocaleString('sr-RS') },
    { label: 'UN taksa', value: `${Number(complianceRow?.unTaxPercent ?? 0).toLocaleString('sr-RS')}%` }
  ];

  return (
    <article className={`un-member-card${violationCount > 0 ? ' is-violation' : ''}`}>
      <header className="un-member-card-head">
        <UnAvatar name={member.stateName} tone={violationCount > 0 ? 'alert' : ''} />
        <div className="un-member-card-title">
          <strong>{member.stateName}</strong>
          <span>
            <UnEntityBadge isConfederation={member.isConfederation} />
            <small>od {formatUnInGameDate(member.joinedYear, member.joinedMonth)}</small>
          </span>
        </div>
        <span className={`un-status ${violationCount > 0 ? 'violation' : 'compliant'}`}>
          {violationCount > 0 ? `${violationCount} prekrsaja` : 'Uskladjena'}
        </span>
      </header>

      <dl className="un-member-stats">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt>{stat.label}</dt>
            <dd>{stat.value}</dd>
          </div>
        ))}
      </dl>

      <div className="un-member-restrictions">
        {restrictionChips.length > 0
          ? restrictionChips.map((chip) => <span key={chip} className="un-restriction-chip">{chip}</span>)
          : <span className="un-restriction-chip is-clear">Bez ogranicenja</span>}
      </div>

      <footer className="un-member-card-actions">
        {ownsState(member.stateId) ? (
          <UnConfirmAction label="Istupanje" confirmLabel="Potvrdi" question={`${member.stateName} napusta UN?`}
            tone="ghost" isBusy={isBusy} onConfirm={() => onEndMembership(member, 'withdrawal')} />
        ) : null}
        <UnConfirmAction label="Iskljucenje" confirmLabel="Potvrdi"
          question="Iskljucenje trazi vazecu rezoluciju ciljanu na clanicu."
          isBusy={isBusy} onConfirm={() => onEndMembership(member, 'expulsion')} />
      </footer>
    </article>
  );
}

export default UnMemberCard;
