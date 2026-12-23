import { DEFENSE_POST } from '../../../utils/defenseDeskUi';
import { buildDefenseTreasury, buildRecentDecisions } from '../../../utils/defenseOverviewUi';
import PendingDecisionsBar from '../PendingDecisionsBar';
import { DefenseMandateSummary, DefenseMinister, DefenseRecentDecisions } from './DefensePeople';
import DefenseShortage from './DefenseShortage';
import DefenseTreasury from './DefenseTreasury';

// Pregled (REQ-SW-1411, #888): lijevo kasa i manjak, desno ministar, mandat i odluke, ili otvoreni detalj umjesto njih.
function DefenseOverview({ government, mandate, finances, context, drafts, detail, detailKey, onDetail, onReport, onMandate, onAppoint }) {
  const { overview, simulationId, stateId, canEdit } = context;
  const { decisions } = overview;
  return (
    <div className="ks-defense-overview">
      <div className="ks-defense-left">
        <DefenseTreasury treasury={buildDefenseTreasury(finances.record)} finances={finances} isDetailOpen={detailKey === 'spending'} onSpending={() => onDetail('spending')} />
        <DefenseShortage simulationId={simulationId} stateId={stateId} canEdit={canEdit} />
      </div>
      {detail ?? (
        <div className="ks-defense-right">
          {decisions.length ? (
            <PendingDecisionsBar simulationId={simulationId} stateId={stateId}
              record={{ ...government.record, pendingDecisions: decisions }} canEdit={canEdit} onAnswered={government.reload} />
          ) : null}
          <DefenseMinister government={government} overview={overview} simulationId={simulationId} canEdit={canEdit} onAppoint={onAppoint} />
          <DefenseMandateSummary mandate={mandate} overview={overview} drafts={drafts} canEdit={canEdit} onMandate={onMandate} onReport={onReport} />
          <DefenseRecentDecisions entries={buildRecentDecisions(mandate.record, government.record, DEFENSE_POST)} latest={overview.latest}
            isReady={Boolean(mandate.record && government.record)} onReport={onReport} onHistory={() => onDetail('history')} />
        </div>
      )}
    </div>
  );
}

export default DefenseOverview;
