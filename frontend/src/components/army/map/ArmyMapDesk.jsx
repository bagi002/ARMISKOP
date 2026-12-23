import { useEffect, useMemo } from 'react';
import useReorganization from '../../../hooks/useReorganization';
import { GameTabs } from '../../ui';
import FormationMap from '../formations/FormationMap';
import ArmyTaskPanel from '../task/ArmyTaskPanel';

const STAGES = Object.freeze([
  { key: 'before', label: 'Sada', hint: 'Formacije kakve su danas' },
  { key: 'after', label: 'Poslije', hint: 'Formacije poslije prihvaćenih izmjena' }
]);

// Karta vojske (REQ-SW-1375, REQ-SW-1376, REQ-SW-1377, REQ-SW-1417): karta preko cijele površine, a nad njom desno jedna
// ploča. Prijedlog reorganizacije se crta samo dok je ona otvorena; sa izborom igrač radi na sadašnjem stanju.
function ArmyMapDesk({ centerRequest, onCenter, onLockChange, ...panel }) {
  const { work, area, borders, army } = panel;
  const { formations, task } = work;
  const reorganization = useReorganization(formations);
  const { acceptedIds, after, isAfter, mode, moves, setAfter } = reorganization;
  const isPreview = Boolean(mode) && task === 'reorganize';
  const { territory, territoryView } = formations;
  // Dok je otvorena reorganizacija, karta pokazuje njen ishod i granice se ne pomjeraju.
  useEffect(() => { onLockChange(isPreview); return () => onLockChange(false); }, [isPreview]); // eslint-disable-line react-hooks/exhaustive-deps
  // „Poslije“ pokazuje prostore koje bi formacije držale sa novim sastavom i mjestima, po istom računu.
  const shown = useMemo(() => (isPreview && isAfter ? territoryView.drawPreview(after) : null) ?? territory, [isPreview, isAfter, after, territory]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <FormationMap formations={formations} armyId={army.id} centerRequest={centerRequest} territory={shown}
        moves={isPreview ? moves : undefined} acceptedIds={acceptedIds} area={area} borders={borders} onCenter={onCenter}>
        {isPreview ? (
          <div className="ks-army-map-stage">
            <GameTabs asFilter label="Stanje na karti" tabs={STAGES} activeKey={isAfter ? 'after' : 'before'} onChange={(key) => setAfter(key === 'after')} />
          </div>
        ) : null}
      </FormationMap>
      <ArmyTaskPanel {...panel} reorganization={reorganization} onCenter={() => onCenter('selection')} />
    </>
  );
}

export default ArmyMapDesk;
