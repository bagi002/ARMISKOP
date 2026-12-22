import useFormationArea from '../../../hooks/useFormationArea';
import useReorganization from '../../../hooks/useReorganization';
import { GameTabs } from '../../ui';
import FormationMap from '../formations/FormationMap';
import ArmyMapAreaPlan from './ArmyMapAreaPlan';
import ArmyMapFormations from './ArmyMapFormations';
import ArmyMapReorganization from './ArmyMapReorganization';
import ArmyMapSelection from './ArmyMapSelection';

const STAGES = Object.freeze([
  { key: 'before', label: 'Sada', hint: 'Formacije kakve su danas' },
  { key: 'after', label: 'Poslije', hint: 'Formacije poslije prihvaćenih izmjena' }
]);
const MAP_ASPECT = 1.5;

// Karta vojske (REQ-SW-1375, REQ-SW-1376, REQ-SW-1377): velika karta sa područjima formacija, a desno spisak formacija i ispod
// njega reorganizacija cijele vojske, radnje za izbor ili raspored izabrane formacije po zadatom prostoru.
function ArmyMapDesk({ formations, army, simulationId, isSaving, centerRequest, onCenter, onMove, onBatch, onCreateFormation, onOpenList }) {
  const reorganization = useReorganization(formations);
  const area = useFormationArea({ formations, simulationId, onBatch });
  const hasSelection = formations.summary.roots.length > 0;
  const { acceptedIds, after, before, isAfter, mode, moves, setAfter } = reorganization;
  // Sa izborom igrač radi na sadašnjem stanju; prijedlog se vraća čim se izbor poništi.
  const isPreview = Boolean(mode) && !hasSelection;
  return (
    <>
      <FormationMap formations={formations} armyId={army.id} centerRequest={centerRequest} frameAspect={MAP_ASPECT} layout={isPreview && isAfter ? after : before}
        moves={isPreview ? moves : undefined} acceptedIds={acceptedIds} area={area}>
        {isPreview ? (
          <div className="ks-army-map-stage">
            <GameTabs asFilter label="Stanje na karti" tabs={STAGES} activeKey={isAfter ? 'after' : 'before'} onChange={(key) => setAfter(key === 'after')} />
          </div>
        ) : null}
      </FormationMap>
      <aside className="ks-army-map-side">
        <ArmyMapFormations formations={formations} before={before} after={isPreview ? after : null} isUnits={reorganization.levelKey === 'units'} isSaving={isSaving} isLocked={area.isDrawing || Boolean(area.plan)} onMove={onMove} />
        {area.plan ? <ArmyMapAreaPlan area={area} isBusy={isSaving || formations.mapUnits.isBusy} /> : hasSelection ? (
          <ArmyMapSelection formations={formations} area={area} simulationId={simulationId} isSaving={isSaving} onBatch={onBatch} onCenter={onCenter} onCreateFormation={onCreateFormation} onOpenList={onOpenList} />
        ) : (
          <ArmyMapReorganization reorganization={reorganization} formations={formations} simulationId={simulationId} isSaving={isSaving} onBatch={onBatch} />
        )}
      </aside>
    </>
  );
}

export default ArmyMapDesk;
