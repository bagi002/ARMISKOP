import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useConfirm } from '../components/ui';
import { formatEur } from '../utils/cityEconomyUi';

// Podrazumijevano ime nove vlade; redni broj čuva drugu vladu iste nacije od zauzetog imena.
function suggestGovernmentName(record) {
  const base = `${record?.nationality?.name ?? 'Sunarodnici'} - vlada u egzilu`;
  const taken = new Set((record?.movements ?? []).map((movement) => movement.name));
  let name = base;
  for (let number = 2; taken.has(name); number += 1) name = `${base} ${number}`;
  return name;
}

const WAR_REQUESTS = Object.freeze(['uprising', 'join_war', 'declare_war']);

// Radnje Sunarodnika sa potvrdama, porukama i prelaskom na rat ili novu vladu (REQ-SW-649, REQ-SW-650, REQ-SW-706, REQ-SW-912).
// Zajedničke su za postojeći panel i dosije države (REQ-SW-1364). `onChanged` osvježava Odnose poslije uspjele radnje.
function useKinActions(simulationId, { record, act }, onChanged = null) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const [typedName, setTypedName] = useState(null);
  const [control, setControl] = useState('ai');
  const name = typedName ?? suggestGovernmentName(record);
  const form = { name, setName: setTypedName, control, setControl };

  const run = async (...args) => {
    const result = await act(...args);
    if (result) await onChanged?.();
    return result;
  };
  const confirmSwitch = async () => (control !== 'player' ? true : confirm({
    title: 'Preći na novu vladu?',
    message: 'Ti ćeš voditi novu vladu u egzilu, a tvojom sadašnjom državom od sada upravlja njena vlada. Ovo se ne može vratiti.',
    confirmLabel: 'Pređi na novu vladu',
    tone: 'red'
  }));
  const found = async (amount, hostStateId) => {
    if (!(await confirmSwitch())) return;
    const result = await run('government', { name, amount, hostStateId, control }, `Osnovana je vlada u egzilu ${name}.`);
    if (result?.control === 'player' && result.movementStateId) navigate(`/simulations/${simulationId}/states/${result.movementStateId}`);
  };
  const fund = (target, amount) => run('funds', { movementStateId: target.id, amount }, `${target.name}: uplaćeno ${formatEur(amount)}.`);
  // Zahtjev stvorenoj drzavi (REQ-SW-912..914): poruka zavisi od njene odluke.
  const request = async (option, action, body, targetLabel) => {
    if (WAR_REQUESTS.includes(body.kind)) {
      const approved = await confirm({
        title: `${action.label}?`,
        message: `${option.name}: ${action.label.toLowerCase()}${targetLabel ? ` (${targetLabel})` : ''}. Ako prihvati, rat počinje odmah; odbijanje kvari odnos.`,
        confirmLabel: 'Zatraži', tone: 'red'
      });
      if (!approved) return;
    }
    const result = await run('requests', body, (answer) => (answer?.accepted ? `${option.name} prihvata: ${action.label}.` : `${option.name} odbija. ${answer?.reason ?? ''}`));
    if (result?.accepted && result.warId) navigate(`/simulations/${simulationId}/wars/${result.warId}`);
  };
  const invest = (city, points) => run('birth-share', { cityId: city.id, points }, `${city.name}: povećan je udio tvoje nacije u rođenima.`);
  const launch = async (target) => {
    const approved = await confirm({
      title: 'Finansirati ustanak?',
      message: `${target.name}: ${target.cities.length} grad(ova) za ${formatEur(target.cost)}. Automatski počinje rat ustanika i te države.`,
      confirmLabel: 'Finansiraj ustanak',
      tone: 'red'
    });
    if (!approved || !(target.movementName || (await confirmSwitch()))) return;
    const result = await run('uprising', { targetStateId: target.stateId, name, control }, 'Ustanak je počeo.');
    if (result?.warId) navigate(`/simulations/${simulationId}/wars/${result.warId}`);
  };

  return { form, found, fund, request, invest, launch };
}

export default useKinActions;
