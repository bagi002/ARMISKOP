import UnAttentionList from './UnAttentionList';
import UnOverviewSummary, { UnWorkspaceLinks } from './UnOverviewSummary';

// Pocetni tab UN stranice (REQ-SW-208): sta trazi paznju, trezor, clanice i najnoviji dogadjaji, sa precicama u celine.
// Komandni sto ima svoj ulazni ekran (UnDeskOverview, REQ-SW-1412).
function UnOverviewTab({ unOrganization, attentionItems, complianceByStateId, onNavigate }) {
  return (
    <div className="un-overview">
      <UnWorkspaceLinks onNavigate={onNavigate} />
      <section className="un-card un-overview-attention">
        <header className="un-card-head">
          <h3>Traži pažnju <span className="un-count-pill">{attentionItems.length}</span></h3>
        </header>
        <UnAttentionList items={attentionItems} memberCount={(unOrganization.memberStates ?? []).length}
          majorityThreshold={unOrganization.majorityThreshold} onNavigate={onNavigate} />
      </section>
      <UnOverviewSummary unOrganization={unOrganization} complianceByStateId={complianceByStateId} onNavigate={onNavigate} />
    </div>
  );
}

export default UnOverviewTab;
