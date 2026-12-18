import StateArmyPanel from '../StateArmyPanel';
import StateUprisingPanel from '../StateUprisingPanel';
import StateGuerrillaPanel from '../StateGuerrillaPanel';
import StateGovernmentTab from '../government/StateGovernmentTab';
import StateRelationsTab from '../diplomacy/StateRelationsTab';
import ConfederationDissolutionCard from '../confederation/ConfederationDissolutionCard';
import { findSectionGroup } from '../../utils/stateSectionsUi';
import { SectionHeader } from '../ui';
import AlliedDeploymentsCard from './AlliedDeploymentsCard';
import StateCitiesTab from './StateCitiesTab';
import StateFactoriesTab from './StateFactoriesTab';
import PeacekeepingContributeCard from './PeacekeepingContributeCard';
import StateEconomyTab from './StateEconomyTab';
import StateManageTab from './StateManageTab';
import StateOverviewTab from './StateOverviewTab';
import StatePeopleTab from './StatePeopleTab';

const SECTION_DESCRIPTIONS = Object.freeze({
  overview: 'Sta ceka tvoju odluku i kako drzava stoji.',
  uprising: 'Drzava nema teritoriju; gerila se sprema, a ustankom vraca gradove.',
  economy: 'Novac drzave: obracun, budzeti, krediti i obaveze.',
  government: 'Premijer, ministri i odluke vlade.',
  people: 'Stanovnistvo, zaposlenost, nacionalnosti i obrazovanje.',
  cities: 'Gradovi drzave, njihova infrastruktura i okupacija.',
  factories: 'Fabrike, nivoi i iskustvo.',
  manage: 'Grupna ulaganja, glavni grad i odluke o teritoriji.',
  armies: 'Ministarstvo odbrane: vojske, snaga i budzeti.',
  relations: 'Odnosi sa drugim drzavama i sporazumi.'
});

function renderContent(sectionKey, props) {
  const { simulationId, stateId, record, finances, statistics, summary, summaryError, isMine, manage } = props;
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
    case 'economy': return <StateEconomyTab simulationId={simulationId} stateId={stateId} finances={finances} />;
    case 'government': return <StateGovernmentTab simulationId={simulationId} stateId={stateId} />;
    case 'people': return <StatePeopleTab simulationId={simulationId} record={record} statistics={statistics} />;
    case 'cities': return <StateCitiesTab simulationId={simulationId} record={record} manage={manage} />;
    case 'factories': return <StateFactoriesTab simulationId={simulationId} record={record} manage={manage} />;
    case 'manage': return props.canManage ? <StateManageTab simulationId={simulationId} record={record} {...manage} /> : null;
    case 'armies':
      return (
        <StateArmyPanel simulationId={simulationId} stateId={stateId} armies={armies} armyCategories={armyCategories} armyPoints={armyPoints}
          armySoldiers={armySoldiers} armyFormationSoldiers={armyFormationSoldiers} showState={showMembers} showBudgets={!state.isUnEntity}>
          {!state.isUnEntity && state.canManage ? <PeacekeepingContributeCard simulationId={simulationId} stateId={state.id}
            armies={armies} canManage={state.canManage} onDone={manage.onRefresh} /> : null}
          {!state.isUnEntity && state.canManage ? <AlliedDeploymentsCard simulationId={simulationId} stateId={state.id} onDone={manage.onRefresh} /> : null}
        </StateArmyPanel>
      );
    case 'relations':
      return (
        <>
          {(isMine || props.canUseGmTools) && state.canManage && !state.isConfederation && !state.isUnEntity ? (
            <ConfederationDissolutionCard key={state.id} simulationId={simulationId} state={state} onDone={manage.onRefresh} />
          ) : null}
          <StateRelationsTab simulationId={simulationId} stateId={stateId} />
        </>
      );
    default:
      return (
        <StateOverviewTab simulationId={simulationId} record={record} finances={finances} statistics={statistics}
          summary={summary} summaryError={summaryError} isMine={isMine} onOpenSection={props.onOpenSection} />
      );
  }
}

// Sadrzaj izabrane sekcije u zajednickom okviru (REQ-SW-621): grupa i naslov, opis ili upozorenje sekcije.
// Sekcije prate raspored pokazatelji -> odluke -> izvjestaj (taskovi 33-36).
function StateSectionView({ section, ...props }) {
  const group = findSectionGroup(section);
  return (
    <section className="sc-section" aria-labelledby={`sc-section-${section.key}`}>
      <div id={`sc-section-${section.key}`} className="sc-section-head">
        <SectionHeader as="h2" eyebrow={group?.label} title={section.label}
          description={section.alert ? `! ${section.alert}` : SECTION_DESCRIPTIONS[section.key]} />
      </div>
      {renderContent(section.key, props)}
    </section>
  );
}

export default StateSectionView;
