import UnAttentionList from './UnAttentionList';
import UnAvatar from './UnAvatar';
import UnTimeline from './UnTimeline';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { formatUnInGameDate } from '../utils/simulationUnUi';
import { resolveTransferTypeLabel } from '../utils/unTreasuryUi';
import { GameButton } from './ui';


const MAX_MEMBER_AVATARS = 12;
const WORKSPACES = [
  { tab: 'assembly', section: 'admission', label: 'Prijem članica' },
  { tab: 'resolutions', section: 'votes', label: 'Glasanja o rezolucijama' },
  { tab: 'resolutions', section: 'composer', label: 'Novi prijedlog' },
  { tab: 'resolutions', section: 'archive', label: 'Arhiva rezolucija' },
  { tab: 'compliance', label: 'Nadzor' },
  { tab: 'treasury', section: 'loans', label: 'MMF krediti' },
  { tab: 'treasury', section: 'armies', label: 'UN vojske' }
];

// Pocetni tab UN stranice (REQ-SW-208): sta trazi paznju, trezor, clanice i najnoviji dogadjaji, sa precicama u celine.
function UnOverviewTab({ unOrganization, attentionItems, complianceByStateId, onNavigate, desk = false }) {
  const memberStates = unOrganization.memberStates ?? [];
  const recentTransfers = (unOrganization.recentBudgetTransfers ?? []).slice(0, 4);
  const activeLoans = (unOrganization.imfLoans ?? []).filter((loan) => loan.status === 'active');
  const remainingDebt = activeLoans.reduce((total, loan) => total + Number(loan.remainingAmount ?? 0), 0);

  const attention = <UnAttentionList items={attentionItems} memberCount={memberStates.length}
    majorityThreshold={unOrganization.majorityThreshold} onNavigate={onNavigate} />;
  const summary = (
    <>
      <section className="un-card un-overview-treasury">
        <header className="un-card-head">
          <h3>Trezor</h3>
          <GameButton variant="ghost" onClick={() => onNavigate('treasury', 'inflows')}>Otvori</GameButton>
        </header>
        <strong className="un-overview-balance">{formatRoundedCurrency(unOrganization.treasuryBudget ?? 0)}</strong>
        <span className="ui-muted">
          {activeLoans.length > 0 ? `${activeLoans.length} aktivnih MMF kredita · preostali dug ${formatRoundedCurrency(remainingDebt)}` : 'Nema aktivnih MMF kredita'}
        </span>
        {recentTransfers.length > 0 ? (
          <ul className="un-ledger is-compact">
            {recentTransfers.map((transfer) => (
              <li key={transfer.id}>
                <span>
                  <strong>{transfer.fromStateName}</strong>
                  <small>{resolveTransferTypeLabel(transfer.transferType)} · {formatUnInGameDate(transfer.transferYear, transfer.transferMonth)}</small>
                </span>
                <span className="un-ledger-amount">+{formatRoundedCurrency(transfer.amount)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="ui-muted">Trezor još nije primio uplate.</p>}
      </section>

      <section className="un-card un-overview-members">
        <header className="un-card-head">
          <h3>Članice <span className="un-count-pill">{memberStates.length}</span></h3>
          <GameButton variant="ghost" onClick={() => onNavigate('assembly', 'members')}>Sve članice</GameButton>
        </header>
        {memberStates.length > 0 ? (
          <div className="un-avatar-cloud">
            {memberStates.slice(0, MAX_MEMBER_AVATARS).map((member) => (
              <span key={member.stateId} className="un-avatar-chip" title={member.stateName}>
                <UnAvatar name={member.stateName} size="sm"
                  tone={(complianceByStateId.get(Number(member.stateId))?.violationCount ?? 0) > 0 ? 'alert' : ''} />
                {member.stateName}
              </span>
            ))}
            {memberStates.length > MAX_MEMBER_AVATARS ? <span className="un-avatar-chip is-more">+{memberStates.length - MAX_MEMBER_AVATARS}</span> : null}
          </div>
        ) : (
          <p className="ui-muted">UN još nema članica. Prva država koja zatraži prijem postaje članica automatski.</p>
        )}
      </section>

      <section className="un-card un-overview-timeline">
        <header className="un-card-head">
          <h3>Najnovije</h3>
          <GameButton variant="ghost" onClick={() => onNavigate('assembly', 'timeline')}>Cijela hronologija</GameButton>
        </header>
        <UnTimeline unOrganization={unOrganization} limit={6} showFilters={false} />
      </section>
    </>
  );

  return (
    <div className={desk ? 'un-overview ks-un-overview' : 'un-overview'}>
      <nav className="un-overview-links" aria-label="Prečice iz pregleda UN-a">
        {WORKSPACES.map(({ tab, section, label }) => (
          <GameButton key={label} size="small" onClick={() => onNavigate(tab, section)}>{label}</GameButton>
        ))}
      </nav>
      <section className="un-card un-overview-attention">
        <header className="un-card-head">
          <h3>Traži pažnju <span className="un-count-pill">{attentionItems.length}</span></h3>
        </header>
        {desk ? (
          <div className="ks-scroll ks-un-attention-scroll" role="region" aria-label="Odluke koje traže pažnju" tabIndex={0}>
            {attention}
          </div>
        ) : attention}
      </section>

      {desk ? (
        <aside className="ks-scroll ks-un-overview-summary" aria-label="Stanje organizacije" tabIndex={0}>{summary}</aside>
      ) : summary}
    </div>
  );
}

export default UnOverviewTab;
