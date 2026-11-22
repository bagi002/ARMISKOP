import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useKinSupport from '../../hooks/useKinSupport';
import { formatEur } from '../../utils/cityEconomyUi';
import { ErrorState, LoadingState, useConfirm } from '../ui';
import KinBirthSection from './KinBirthSection';
import KinMovementSection from './KinMovementSection';
import KinUprisingSection from './KinUprisingSection';

// Pomoc svojoj nacionalnosti u drugim drzavama (REQ-SW-649, REQ-SW-650).
function KinSupportPanel({ simulationId, stateId }) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { record, error, busy, act } = useKinSupport(simulationId, stateId);
  const [typedName, setTypedName] = useState(null);

  if (!record) return error ? <ErrorState message={error} /> : <LoadingState message="Ucitavanje sunarodnika..." />;
  const name = typedName ?? `${record.nationality?.name ?? 'Sunarodnici'} - vlada u egzilu`;

  const found = (amount, hostStateId) => act(
    'government',
    { name, amount, hostStateId },
    `Osnovana je vlada u egzilu ${name}.`
  );
  const fund = (movement, amount) => act('funds', { movementStateId: movement.id, amount }, `${movement.name}: uplaceno ${formatEur(amount)}.`);
  const invest = (city, points) => act('birth-share', { cityId: city.id, points }, `${city.name}: povecan je udio tvoje nacije u rodjenima.`);
  const launch = async (target) => {
    const approved = await confirm({
      title: 'Finansirati ustanak?',
      message: `${target.name}: ${target.cities.length} grad(ova) za ${formatEur(target.cost)}. Automatski pocinje rat ustanika i te drzave.`,
      confirmLabel: 'Finansiraj ustanak',
      tone: 'red'
    });
    if (!approved) return;
    const result = await act('uprising', { targetStateId: target.stateId, name }, 'Ustanak je poceo.');
    if (result?.warId) navigate(`/simulations/${simulationId}/wars/${result.warId}`);
  };

  return (
    <div className="kin-support">
      <div className="kin-columns">
        <KinMovementSection simulationId={simulationId} record={record} name={name} onNameChange={setTypedName}
          busy={busy} onFound={found} onFund={fund} />
        <KinUprisingSection record={record} name={name} busy={busy} onLaunch={launch} />
      </div>
      <KinBirthSection record={record} busy={busy} onInvest={invest} />
    </div>
  );
}

export default KinSupportPanel;
