import { useSearchParams } from 'react-router-dom';
import { resolveDirectoryReturnPath } from '../../utils/cityReturnPath';
import { formatEur } from '../../utils/cityEconomyUi';
import { NEW_ITEM, resolveSelection } from '../../hooks/useCityPageSelection';
import { guidanceForUniversity } from '../../utils/universityControlUi';
import UniversityBuildRow from '../education/UniversityBuildRow';
import UniversityCard from '../education/UniversityCard';
import CityAssetLayout from './CityAssetLayout';
import ScienceCenterBuild from './ScienceCenterBuild';
import ScienceCenterCard from './ScienceCenterCard';
import CityUniversityList from './CityUniversityList';
import { UNIVERSITY_EXPLANATIONS } from './CityRules';
import { GameButton, GamePanel } from '../ui';

const CENTER_PREFIX = 'centar-';
const KINDS = Object.freeze([{ key: 'university', label: 'Univerziteti' }, { key: 'center', label: 'Centri' }]);

// Spisak: svaki univerzitet, a odmah ispod njega njegov centar.
function listScienceItems(universities, centers) {
  return universities.flatMap((university) => [
    { ...university, kind: 'university' },
    ...centers.filter((center) => center.universityId === university.id)
      .map((center) => ({ ...center, id: `${CENTER_PREFIX}${center.id}`, centerId: center.id, kind: 'center' }))
  ]);
}

function UniversitiesSummary({ universities }) {
  const upkeep = universities.filter((university) => !university.isClosed).reduce((sum, university) => sum + university.upkeep, 0);
  return (
    <dl className="city-factory-summary">
      <div><dt>Održavanje po potezu</dt><dd className={upkeep > 0 ? 'negative' : ''}>−{formatEur(upkeep)}</dd></div>
      <div><dt>Aktivni diplomci</dt><dd>{universities.reduce((sum, university) => sum + university.activeGraduates, 0)}</dd></div>
    </dl>
  );
}

// Kartica "Nauka" (REQ-SW-1581): univerzitet sa usmjerenjem i njegov naučni centar (REQ-SW-1624).
// Povratak u imenik iz kojeg je grad otvoren je u drugoj traci (REQ-SW-1074), inače ovdje stoji veza na sve univerzitete.
function CityScienceTab({ simulationId, universities, costs, suggestedName, fund, busyAction, selectedId, onSelect, onBuild, onInvest, onUpdate, stateId, focusLock, managedByConfederation = false, science, onBuildCenter, onInvestCenter, onBranch }) {
  const [searchParams] = useSearchParams();
  const fromDirectory = resolveDirectoryReturnPath(searchParams, simulationId, 'universities');
  const names = universities.map((university) => university.name);
  const items = listScienceItems(universities, science?.centers ?? []);
  const selection = resolveSelection(items, selectedId);
  const center = selection.item?.kind === 'center' ? science.centers.find((entry) => entry.id === selection.item.centerId) : null;
  const withoutCenter = selection.item?.kind === 'university' && science && costs.canBuild
    && !science.centers.some((entry) => entry.universityId === selection.item.id);

  return (
    <CityAssetLayout
      title="Nauka u gradu"
      summary={<UniversitiesSummary universities={universities} />}
      items={items}
      kinds={KINDS}
      searchLabel="Pretraži univerzitete i centre"
      detailLabel={center ? 'Detalj naučnog centra' : 'Detalj univerziteta'}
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
      ) : center ? (
        <ScienceCenterCard
          simulationId={simulationId}
          center={center}
          science={science}
          costs={science.costs}
          fund={fund}
          busyAction={busyAction}
          onInvest={onInvestCenter}
          onBranch={onBranch}
          managedByConfederation={managedByConfederation}
        />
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
          centerBuild={withoutCenter ? (
            <ScienceCenterBuild university={selection.item} costs={science.costs} fund={fund}
              isBusy={busyAction === 'build-center'} onBuild={onBuildCenter} />
          ) : null}
        />
      )}
    </CityAssetLayout>
  );
}

export default CityScienceTab;
