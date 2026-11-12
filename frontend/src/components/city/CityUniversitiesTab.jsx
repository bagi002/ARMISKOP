import { Link } from 'react-router-dom';
import { formatEur } from '../../utils/cityEconomyUi';
import { describeGraduateRate, profileLabel } from '../../utils/educationUi';
import { NEW_ITEM, resolveSelection } from '../../hooks/useCityPageSelection';
import UniversityBuildRow from '../education/UniversityBuildRow';
import UniversityCard from '../education/UniversityCard';
import { UniversityRules } from './CityRules';
import SelectableTable from './SelectableTable';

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
  { key: 'upkeep', label: 'Odrzavanje', className: 'numeric', render: (university) => (university.isClosed ? '-' : `−${formatEur(university.upkeep)}`) }
];

// Kartica "Univerziteti": lista levo i detalj izabranog univerziteta desno (ili forma za gradnju).
function CityUniversitiesTab({ simulationId, universities, costs, suggestedName, stateBudget, busyAction, selectedId, onSelect, onBuild, onInvest, onUpdate }) {
  const names = universities.map((university) => university.name);
  const selection = resolveSelection(universities, selectedId);
  const totalUpkeep = universities.filter((university) => !university.isClosed).reduce((sum, university) => sum + university.upkeep, 0);

  return (
    <section className="panel-card economy-card asset-workspace">
      <div className="asset-toolbar">
        <dl className="city-factory-summary">
          <div><dt>Univerziteti</dt><dd>{universities.length}</dd></div>
          <div><dt>Odrzavanje / potez</dt><dd className={totalUpkeep > 0 ? 'negative' : ''}>−{formatEur(totalUpkeep)}</dd></div>
          <div><dt>Aktivni diplomci</dt><dd>{universities.reduce((sum, university) => sum + university.activeGraduates, 0)}</dd></div>
        </dl>
        <div className="asset-toolbar-actions">
          <Link to={`/simulations/${simulationId}/universities`} className="button ghost">Svi univerziteti sveta</Link>
          <UniversityRules />
          {costs.canBuild ? (
            <button
              type="button"
              className={`button ${selection.isNew ? 'primary' : 'secondary'}`}
              aria-pressed={selection.isNew}
              onClick={() => onSelect(NEW_ITEM)}
            >
              + Novi univerzitet · {formatEur(costs.buildCost)}
            </button>
          ) : null}
        </div>
      </div>

      <div className="asset-master-detail">
        <div className="asset-master">
          {universities.length > 0 ? (
            <SelectableTable
              ariaLabel="Univerziteti grada"
              columns={COLUMNS}
              rows={universities}
              selectedId={selection.item?.id ?? ''}
              onSelect={onSelect}
            />
          ) : (
            <p className="city-empty-note muted-text">
              Grad nema univerzitet. Univerzitet skoluje inzenjere koji fabrikama drzave smanjuju broj potrebnih radnika,
              povecavaju profit, pojeftinjuju razvoj ili usporavaju zastarevanje.
            </p>
          )}
        </div>
        <div className="asset-detail-slot">
          {selection.isNew ? (
            <article className="asset-detail" aria-label="Novi univerzitet">
              <header className="asset-detail-head"><h3>Novi univerzitet</h3></header>
              <UniversityBuildRow
                suggestedName={suggestedName ?? ''}
                cityUniversityNames={names}
                costs={costs}
                stateBudget={stateBudget}
                isBusy={busyAction === 'build-university'}
                onBuild={onBuild}
              />
            </article>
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
            />
          )}
        </div>
      </div>
    </section>
  );
}

export default CityUniversitiesTab;
