import { Link } from 'react-router-dom';
import { formatEur } from '../../utils/cityEconomyUi';
import { describeGraduateRate, profileLabel } from '../../utils/educationUi';
import { NEW_ITEM, resolveSelection } from '../../hooks/useCityPageSelection';
import UniversityBuildRow from '../education/UniversityBuildRow';
import UniversityCard from '../education/UniversityCard';
import { UniversityRules } from './CityRules';
import { DataTable, GameButton, GamePanel } from '../ui';

const COLUMNS = [
  {
    key: 'name',
    label: 'Univerzitet',
    render: (university) => (
      <span className="asset-name-cell">
        <span className={`status-dot ${university.isClosed ? 'bad' : 'good'}`} aria-label={university.isClosed ? 'Zatvoren' : 'Radi'} />
        <strong>{university.name}</strong>
      </span>
    )
  },
  { key: 'level', label: 'Nivo', render: (university) => `Nv. ${university.level}` },
  { key: 'profile', label: 'Profil', render: (university) => profileLabel(university.profile) },
  { key: 'graduates', label: 'Diplomci', render: (university) => (university.isClosed ? 'zatvoren' : describeGraduateRate(university.expectedGraduates)) },
  { key: 'upkeep', label: 'Odrzavanje', align: 'right', render: (university) => (university.isClosed ? '-' : `−${formatEur(university.upkeep)}`) }
];

// Kartica "Univerziteti": lista levo i detalj izabranog univerziteta desno (ili forma za gradnju).
function CityUniversitiesTab({ simulationId, universities, costs, suggestedName, stateBudget, busyAction, selectedId, onSelect, onBuild, onInvest, onUpdate, stateId, focusLock }) {
  const names = universities.map((university) => university.name);
  const selection = resolveSelection(universities, selectedId);
  const totalUpkeep = universities.filter((university) => !university.isClosed).reduce((sum, university) => sum + university.upkeep, 0);

  return (
    <GamePanel className="asset-workspace">
      <div className="asset-toolbar">
        <dl className="city-factory-summary">
          <div><dt>Univerziteti</dt><dd>{universities.length}</dd></div>
          <div><dt>Odrzavanje / potez</dt><dd className={totalUpkeep > 0 ? 'negative' : ''}>−{formatEur(totalUpkeep)}</dd></div>
          <div><dt>Aktivni diplomci</dt><dd>{universities.reduce((sum, university) => sum + university.activeGraduates, 0)}</dd></div>
        </dl>
        <div className="asset-toolbar-actions">
          <GameButton variant="ghost" to={`/simulations/${simulationId}/universities`}>Svi univerziteti sveta</GameButton>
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
        <div className="asset-master">
          <DataTable
            label="Univerziteti grada"
            columns={COLUMNS}
            rows={universities}
            rowKey={(university) => String(university.id)}
            selectedKey={String(selection.item?.id ?? '')}
            onSelect={(university) => onSelect(String(university.id))}
            emptyTitle="Grad nema univerzitet"
            emptyMessage="Univerzitet skoluje inzenjere koji fabrikama drzave smanjuju broj potrebnih radnika, povecavaju profit, pojeftinjuju razvoj ili usporavaju zastarevanje."
          />
        </div>
        <div className="asset-detail-slot">
          {selection.isNew ? (
            <GamePanel as="article" className="asset-detail" aria-label="Novi univerzitet" title="Novi univerzitet">
              <GamePanel title="Odluke" chamfered={false} className="asset-decisions">
              <UniversityBuildRow
                suggestedName={suggestedName ?? ''}
                cityUniversityNames={names}
                costs={costs}
                stateBudget={stateBudget}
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
              stateBudget={stateBudget}
              busyAction={busyAction}
              onInvest={onInvest}
              onUpdate={onUpdate}
              stateId={stateId ?? selection.item.stateId}
              focusLocked={Boolean(focusLock?.locked)}
              guidance={focusLock?.guidance ?? null}
            />
          )}
        </div>
      </div>
    </GamePanel>
  );
}

export default CityUniversitiesTab;
