import StateArmyPanel from '../StateArmyPanel';
import StateUprisingPanel from '../StateUprisingPanel';
import StateGuerrillaPanel from '../StateGuerrillaPanel';
import StateDefenseDesk from '../government/defense/StateDefenseDesk';
import { GameButton } from '../ui';
import StateGovernmentTab from '../government/StateGovernmentTab';
import StateRelationsTab from '../diplomacy/StateRelationsTab';
import ConfederationDissolutionCard from '../confederation/ConfederationDissolutionCard';
import AlliedDeploymentsCard from './AlliedDeploymentsCard';
import StateCitiesTab from './StateCitiesTab';
import StateFactoriesTab from './StateFactoriesTab';
import PeacekeepingContributeCard from './PeacekeepingContributeCard';
import StateEconomyTab from './StateEconomyTab';
import StateManageTab from './StateManageTab';
import StateOverviewTab from './StateOverviewTab';
import StatePeopleTab from './StatePeopleTab';
import StateTerritoryDesk from './StateTerritoryDesk';

const SECTION_DESCRIPTIONS = Object.freeze({
  uprising: 'Država nema teritoriju; gerila se sprema, a ustankom vraća gradove.',
  economy: 'Novac države: obračun, budžeti, krediti i obaveze.',
  government: 'Premijer, ministri i odluke vlade.',
  people: 'Stanovništvo, zaposlenost, nacionalnosti i obrazovanje.',
  cities: 'Gradovi države, njihova infrastruktura i okupacija.',
  factories: 'Fabrike, nivoi i iskustvo.',
  manage: 'Grupna ulaganja, glavni grad i odluke o teritoriji.',
  armies: 'Ministarstvo odbrane: vojske, snaga i budžeti.',
  relations: 'Odnosi sa drugim državama i sporazumi.'
});

function renderContent(sectionKey, props) {
  const { simulationId, stateId, record, finances, statistics, summary, summaryError, summaryLoading, isMine, manage, stateDesk } = props;
  const { state, armies, armyCategories, armyPoints, armySoldiers, armyFormationSoldiers } = record;
  const showMembers = state.isConfederation;
  switch (sectionKey) {
    case 'uprising':
      return (
        <>
          <StateUprisingPanel simulationId={simulationId} state={state} />
          <StateGuerrillaPanel simulationId={simulationId} state={state} />
        </>
      );
    case 'economy': return <StateEconomyTab simulationId={simulationId} stateId={stateId} finances={finances} statistics={statistics} desk={props.economyDesk} state={state} simulation={record.simulation} />;
    case 'defense':
      return (
        <StateDefenseDesk simulationId={simulationId} stateId={stateId} finances={finances} abroad={!state.isUnEntity && state.canManage ? (
          <>
            <PeacekeepingContributeCard simulationId={simulationId} stateId={state.id} armies={armies} canManage={state.canManage} onDone={manage.onRefresh} />
            <AlliedDeploymentsCard simulationId={simulationId} stateId={state.id} onDone={manage.onRefresh} />
          </>
        ) : null} />
      );
    case 'government': return <StateGovernmentTab simulationId={simulationId} stateId={stateId} desk={props.governmentDesk} />;
    case 'people': return <StatePeopleTab simulationId={simulationId} record={record} statistics={statistics} desk={stateDesk} />;
    case 'cities': return <StateCitiesTab simulationId={simulationId} record={record} manage={manage} />;
    case 'factories': return <StateFactoriesTab simulationId={simulationId} record={record} manage={manage} />;
    case 'manage': return props.canManage ? <StateManageTab simulationId={simulationId} record={record} {...manage} /> : null;
    case 'armies':
      return (
        <>
          {props.defenseLink ? <GameButton size="small" to={props.defenseLink}>Otvori Ministarstvo odbrane</GameButton> : null}
          <StateArmyPanel simulationId={simulationId} stateId={stateId} armies={armies} armyCategories={armyCategories} armyPoints={armyPoints}
            armySoldiers={armySoldiers} armyFormationSoldiers={armyFormationSoldiers} showState={showMembers} showBudgets={!state.isUnEntity}>
            {!state.isUnEntity && state.canManage ? <PeacekeepingContributeCard simulationId={simulationId} stateId={state.id}
              armies={armies} canManage={state.canManage} onDone={manage.onRefresh} /> : null}
            {!state.isUnEntity && state.canManage ? <AlliedDeploymentsCard simulationId={simulationId} stateId={state.id} onDone={manage.onRefresh} /> : null}
          </StateArmyPanel>
        </>
      );
    case 'relations':
      return (
        <StateRelationsTab simulationId={simulationId} stateId={stateId}
          dissolution={(isMine || props.canUseGmTools) && state.canManage && !state.isConfederation && !state.isUnEntity ? (
            <ConfederationDissolutionCard key={state.id} simulationId={simulationId} state={state} simulation={record.simulation} onDone={manage.onRefresh} />
          ) : null} />
      );
    default:
      return (
        <StateOverviewTab simulationId={simulationId} record={record} finances={finances} statistics={statistics}
          desk={stateDesk} summary={summary} summaryError={summaryError} summaryLoading={summaryLoading} isMine={isMine} onOpenSection={props.onOpenSection} />
      );
  }
}

// Sadržaj izabrane sekcije u zajedničkom okviru (REQ-SW-621, REQ-SW-956): opis ili upozorenje sekcije; Pregled ga
// nema, jer odmah počinje listom odluka. Naslov sekcije je aktivna stavka navigacije, pa je h2 samo za čitač ekrana.
// U Komandnom stolu (`desk`) opis ne zauzima prostor, a upozorenje sekcije ostaje (REQ-SW-1285).
function StateSectionView({ section, desk = false, stateDesk = false, economyDesk = false, ...props }) {
  const territory = stateDesk && ['cities', 'factories'].includes(section.key);
  return (
    <section className="sc-section" aria-labelledby={`sc-section-${section.key}`}>
      <div className="sc-section-head">
        <h2 id={`sc-section-${section.key}`} className="visually-hidden">{section.label}</h2>
        {stateDesk || economyDesk || section.key === 'overview' || (desk && !section.alert) ? null : (
          <p className={section.alert ? 'is-alert' : undefined}>{section.alert ? `! ${section.alert}` : SECTION_DESCRIPTIONS[section.key]}</p>
        )}
      </div>
      {territory ? <StateTerritoryDesk {...props} activeKey={section.key} />
        : stateDesk && !['overview', 'people'].includes(section.key)
          ? <div className="ks-plate ks-state-report ks-scroll">{renderContent(section.key, props)}</div>
          : renderContent(section.key, { ...props, stateDesk, economyDesk })}
    </section>
  );
}

export default StateSectionView;
