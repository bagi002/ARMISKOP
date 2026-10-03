import UnAttentionList from './UnAttentionList';
import UnAvatar from './UnAvatar';
import UnTimeline from './UnTimeline';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { formatUnInGameDate } from '../utils/simulationUnUi';
import { resolveTransferTypeLabel } from '../utils/unTreasuryUi';

const MAX_MEMBER_AVATARS = 12;

// Pocetni tab UN stranice (REQ-SW-208): sta trazi paznju, trezor, clanice i najnoviji dogadjaji, sa precicama u celine.
function UnOverviewTab({ unOrganization, attentionItems, complianceByStateId, onNavigate }) {
  const memberStates = unOrganization.memberStates ?? [];
  const recentTransfers = (unOrganization.recentBudgetTransfers ?? []).slice(0, 4);
  const activeLoans = (unOrganization.imfLoans ?? []).filter((loan) => loan.status === 'active');
  const remainingDebt = activeLoans.reduce((total, loan) => total + Number(loan.remainingAmount ?? 0), 0);

  return (
    <div className="un-overview">
      <section className="un-card un-overview-attention">
        <header className="un-card-head">
          <h3>Trazi paznju <span className="un-count-pill">{attentionItems.length}</span></h3>
        </header>
        <UnAttentionList items={attentionItems} memberCount={memberStates.length}
          majorityThreshold={unOrganization.majorityThreshold} onNavigate={onNavigate} />
      </section>

      <section className="un-card un-overview-treasury">
        <header className="un-card-head">
          <h3>Trezor</h3>
          <button type="button" className="button ghost" onClick={() => onNavigate('treasury', 'inflows')}>Otvori</button>
        </header>
        <strong className="un-overview-balance">{formatRoundedCurrency(unOrganization.treasuryBudget ?? 0)}</strong>
        <span className="muted-text">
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
        ) : <p className="muted-text">Trezor jos nije primio uplate.</p>}
      </section>

      <section className="un-card un-overview-members">
        <header className="un-card-head">
          <h3>Clanice <span className="un-count-pill">{memberStates.length}</span></h3>
          <button type="button" className="button ghost" onClick={() => onNavigate('assembly', 'members')}>Sve clanice</button>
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
          <p className="muted-text">UN jos nema clanica. Prva drzava koja zatrazi prijem postaje clanica automatski.</p>
        )}
      </section>

      <section className="un-card un-overview-timeline">
        <header className="un-card-head">
          <h3>Najnovije</h3>
          <button type="button" className="button ghost" onClick={() => onNavigate('assembly', 'timeline')}>Cela hronologija</button>
        </header>
        <UnTimeline unOrganization={unOrganization} limit={6} showFilters={false} />
      </section>
    </div>
  );
}

export default UnOverviewTab;
