import { useMultiplayer } from '../../context/MultiplayerContext';
import UnAttentionList from '../UnAttentionList';
import UnOverviewSummary, { UnWorkspaceLinks } from '../UnOverviewSummary';
import UnMyObligations from './UnMyObligations';
import UnOpenVotes from './UnOpenVotes';
import UnQuietAssembly from './UnQuietAssembly';

// Ulazni ekran UN-a (REQ-SW-1412, #895): lijevo šta se glasa i kako to pogađa moju državu, desno moje obaveze,
// pa stanje organizacije. Kad se ništa ne glasa, lijevo je predlaganje i posljednje odluke.
function UnDeskOverview({ unOrganization, states, attentionItems, complianceByStateId, isBusy, actions, onNavigate }) {
  const { ownsState, isLoading } = useMultiplayer();
  const owns = (stateId) => !isLoading && ownsState(Number(stateId));
  const openCount = [...unOrganization.resolutions, ...(unOrganization.membershipRequests ?? [])].filter(({ status }) => status === 'pending').length;
  const canPropose = unOrganization.memberStates.some(({ stateId }) => owns(stateId));
  const others = attentionItems.filter((item) => item.target.tab === 'compliance' && !owns(item.stateId));
  return (
    <div className="ks-un-entry">
      <section className="ks-plate" aria-label="Otvorena glasanja">
        <header>
          <h3>{openCount ? `Na glasanju · ${openCount}` : 'Skupština miruje'}</h3>
          <p>{openCount ? 'Glasanje nema rok: traje dok ishod nije odlučen ili dok sve članice ne glasaju.' : 'Nema otvorenih glasanja.'}</p>
        </header>
        <div className="ks-scroll" role="region" aria-label="Spisak glasanja" tabIndex={0}>
          {openCount ? <UnOpenVotes organization={unOrganization} owns={owns} isBusy={isBusy} actions={actions} onNavigate={onNavigate} />
            : <UnQuietAssembly organization={unOrganization} canPropose={canPropose} onNavigate={onNavigate} />}
        </div>
      </section>
      <aside className="ks-scroll ks-un-overview-summary" aria-label="Moje obaveze i stanje organizacije" tabIndex={0}>
        <section className="un-card" aria-label="Moje obaveze">
          <UnMyObligations organization={unOrganization} states={states} owns={owns} isBusy={isBusy} actions={actions} onNavigate={onNavigate} />
        </section>
        {others.length ? (
          <section className="un-card" aria-label="Druge članice u prekršaju">
            <header className="un-card-head"><h3>Druge članice u prekršaju <span className="un-count-pill">{others.length}</span></h3></header>
            <UnAttentionList items={others} memberCount={unOrganization.memberStates.length} majorityThreshold={unOrganization.majorityThreshold} onNavigate={onNavigate} />
          </section>
        ) : null}
        <UnOverviewSummary unOrganization={unOrganization} complianceByStateId={complianceByStateId} onNavigate={onNavigate} />
        <UnWorkspaceLinks onNavigate={onNavigate} />
      </aside>
    </div>
  );
}

export default UnDeskOverview;
