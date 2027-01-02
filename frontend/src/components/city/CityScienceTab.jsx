import { useSearchParams } from 'react-router-dom';
import { resolveDirectoryReturnPath } from '../../utils/cityReturnPath';
import { formatEur } from '../../utils/cityEconomyUi';
import { NEW_ITEM, resolveSelection } from '../../hooks/useCityPageSelection';
import { guidanceForUniversity } from '../../utils/universityControlUi';
import UniversityBuildRow from '../education/UniversityBuildRow';
import UniversityCard from '../education/UniversityCard';
import CityAssetLayout from './CityAssetLayout';
import CityUniversityList from './CityUniversityList';
import { UNIVERSITY_EXPLANATIONS } from './CityRules';
import { GameButton, GamePanel } from '../ui';

function UniversitiesSummary({ universities }) {
  const upkeep = universities.filter((university) => !university.isClosed).reduce((sum, university) => sum + university.upkeep, 0);
  return (
    <dl className="city-factory-summary">
      <div><dt>Održavanje po potezu</dt><dd className={upkeep > 0 ? 'negative' : ''}>−{formatEur(upkeep)}</dd></div>
      <div><dt>Aktivni diplomci</dt><dd>{universities.reduce((sum, university) => sum + university.activeGraduates, 0)}</dd></div>
    </dl>
  );
}

// Kartica "Nauka" (REQ-SW-1581): univerzitet sa usmjerenjem; naučni centar (#1180) se dodaje uz svoj univerzitet.
// Povratak u imenik iz kojeg je grad otvoren je u drugoj traci (REQ-SW-1074), inače ovdje stoji veza na sve univerzitete.
function CityScienceTab({ simulationId, universities, costs, suggestedName, fund, busyAction, selectedId, onSelect, onBuild, onInvest, onUpdate, stateId, focusLock, managedByConfederation = false }) {
  const [searchParams] = useSearchParams();
  const fromDirectory = resolveDirectoryReturnPath(searchParams, simulationId, 'universities');
  const names = universities.map((university) => university.name);
  const selection = resolveSelection(universities, selectedId);

  return (
    <CityAssetLayout
      title="Nauka u gradu"
      summary={<UniversitiesSummary universities={universities} />}
      items={universities.map((university) => ({ ...university, kind: 'university' }))}
      searchLabel="Pretraži univerzitete"
      detailLabel="Detalj univerziteta"
      selected={{ ...selection, onSelect }}
      renderList={(visible) => <CityUniversityList universities={visible} selectedId={selection.item?.id ?? ''} onSelect={onSelect} />}
      note={focusLock?.note ? (
        <p className={`university-control-note tone-${focusLock.tone}`}><strong>{focusLock.label}:</strong> {focusLock.note}</p>
      ) : null}
      actions={(
        <>
          {fromDirectory ? null : <GameButton variant="ghost" to={`/simulations/${simulationId}/universities`}>Svi univerziteti</GameButton>}
          {costs.canBuild ? (
            <GameButton aria-pressed={selection.isNew} onClick={() => onSelect(NEW_ITEM)} variant="secondary">
              + Novi univerzitet · {formatEur(costs.buildCost)}
            </GameButton>
          ) : null}
        </>
      )}
    >
      {selection.isNew ? (
        <GamePanel as="article" className="asset-detail ks-city-detail ks-city-build" aria-label="Novi univerzitet" title="Novi univerzitet">
          <p className="ui-muted">
            Univerzitet školuje inženjere koji fabrikama države smanjuju broj potrebnih radnika, povećavaju profit, pojeftinjuju razvoj ili usporavaju zastarijevanje.
          </p>
          <UniversityBuildRow
            suggestedName={suggestedName ?? ''}
            cityUniversityNames={names}
            costs={costs}
            stateBudget={fund.amount}
            isBusy={busyAction === 'build-university'}
            onBuild={onBuild}
          />
          {UNIVERSITY_EXPLANATIONS.map((item) => (
            <details key={item.title} className="ks-city-explain"><summary>{item.title}</summary>{item.body}</details>
          ))}
        </GamePanel>
      ) : (
        <UniversityCard
          simulationId={simulationId}
          university={selection.item}
          otherNames={names.filter((name) => name !== selection.item.name)}
          costs={costs}
          fund={fund}
          busyAction={busyAction}
          onInvest={onInvest}
          onUpdate={onUpdate}
          stateId={stateId ?? selection.item.stateId}
          focusLocked={Boolean(focusLock?.locked)}
          guidanceReference={guidanceForUniversity(focusLock?.reference, selection.item?.id)}
          guidance={guidanceForUniversity(focusLock?.guidance, selection.item?.id)}
          managedByConfederation={managedByConfederation}
        />
      )}
    </CityAssetLayout>
  );
}

export default CityScienceTab;
