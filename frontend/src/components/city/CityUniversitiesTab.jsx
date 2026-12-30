import { useSearchParams } from 'react-router-dom';
import { resolveDirectoryReturnPath } from '../../utils/cityReturnPath';
import { formatEur } from '../../utils/cityEconomyUi';
import { describeGraduateRate, profileLabel } from '../../utils/educationUi';
import { NEW_ITEM, resolveSelection } from '../../hooks/useCityPageSelection';
import { guidanceForUniversity } from '../../utils/universityControlUi';
import CityAssetRegister from './CityAssetRegister';
import UniversityBuildRow from '../education/UniversityBuildRow';
import UniversityCard from '../education/UniversityCard';
import { UniversityRules } from './CityRules';
import { DataTable, GameButton, GamePanel } from '../ui';

const COLUMNS = [
  {
    key: 'name',
    label: 'Univerzitet',
    longText: true,
    render: (university) => (
      <span className="asset-name-cell">
        <span className={`status-dot ${university.isClosed ? 'bad' : 'good'}`} role="img" aria-label={university.isClosed ? 'Zatvoren' : 'Radi'} />
        <strong>{university.name}</strong>
      </span>
    )
  },
  { key: 'level', label: 'Nivo', render: (university) => `Nv. ${university.level}` },
  { key: 'profile', label: 'Profil', render: (university) => profileLabel(university.profile) },
  { key: 'graduates', label: 'Diplomci po potezu', numeric: true, render: (university) => (university.isClosed ? 'zatvoren' : describeGraduateRate(university.expectedGraduates)) },
  { key: 'upkeep', label: 'Održavanje (€ po potezu)', numeric: true, render: (university) => (university.isClosed ? '—' : `−${formatEur(university.upkeep)}`) }
];

// Kartica "Univerziteti": lista lijevo i detalj izabranog univerziteta desno (ili forma za gradnju).
// Dolazak iz imenika univerziteta nosi ?from= pa "Nazad na univerzitete" vraća iste filtere (REQ-SW-1074).
function CityUniversitiesTab({ simulationId, universities, costs, suggestedName, fund, busyAction, selectedId, onSelect, onBuild, onInvest, onUpdate, stateId, focusLock, managedByConfederation = false }) {
  const [searchParams] = useSearchParams();
  const returnTo = resolveDirectoryReturnPath(searchParams, simulationId, 'universities');
  const names = universities.map((university) => university.name);
  const selection = resolveSelection(universities, selectedId);
  const totalUpkeep = universities.filter((university) => !university.isClosed).reduce((sum, university) => sum + university.upkeep, 0);

  return (
    <GamePanel className="asset-workspace">
      <div className="asset-toolbar">
        <h2>Univerziteti grada</h2>
        <dl className="city-factory-summary">
          <div><dt>Univerziteti</dt><dd>{universities.length}</dd></div>
          <div><dt>Održavanje po potezu</dt><dd className={totalUpkeep > 0 ? 'negative' : ''}>−{formatEur(totalUpkeep)}</dd></div>
          <div><dt>Aktivni diplomci</dt><dd>{universities.reduce((sum, university) => sum + university.activeGraduates, 0)}</dd></div>
        </dl>
        <div className="asset-toolbar-actions">
          {returnTo
            ? <GameButton to={returnTo}>Nazad na univerzitete</GameButton>
            : <GameButton variant="ghost" to={`/simulations/${simulationId}/universities`}>Svi univerziteti</GameButton>}
          <UniversityRules />
          {costs.canBuild ? (
            <GameButton aria-pressed={selection.isNew} onClick={() => onSelect(NEW_ITEM)} variant={selection.isNew ? 'primary' : 'secondary'}
            >
              + Novi univerzitet · {formatEur(costs.buildCost)}
            </GameButton>
          ) : null}
        </div>
      </div>

      {focusLock?.note ? (
        <p className={`university-control-note tone-${focusLock.tone}`}><strong>{focusLock.label}:</strong> {focusLock.note}</p>
      ) : null}

      <div className="asset-master-detail">
        <CityAssetRegister items={universities} label="Pretraži univerzitete">
          {(visible) => (
            <DataTable
              label="Univerziteti grada"
              stickyHeader
              columns={COLUMNS}
              rows={visible}
              rowKey={(university) => String(university.id)}
              selectedKey={String(selection.item?.id ?? '')}
              onSelect={(university) => onSelect(String(university.id))}
              emptyTitle="Grad nema univerzitet"
              emptyMessage="Univerzitet školuje inženjere koji fabrikama države smanjuju broj potrebnih radnika, povećavaju profit, pojeftinjuju razvoj ili usporavaju zastarijevanje."
            />
          )}
        </CityAssetRegister>
        <div className="asset-detail-slot" key={selection.item?.id ?? NEW_ITEM}
          tabIndex={0} role="region" aria-label="Detalj univerziteta">
          {selection.isNew ? (
            <GamePanel as="article" className="asset-detail" aria-label="Novi univerzitet" title="Novi univerzitet">
              <GamePanel title="Odluke" chamfered={false} className="asset-decisions">
              <UniversityBuildRow
                suggestedName={suggestedName ?? ''}
                cityUniversityNames={names}
                costs={costs}
                stateBudget={fund.amount}
                isBusy={busyAction === 'build-university'}
                onBuild={onBuild}
              />
              </GamePanel>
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
        </div>
      </div>
    </GamePanel>
  );
}

export default CityUniversitiesTab;
