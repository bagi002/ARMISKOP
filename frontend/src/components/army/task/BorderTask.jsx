import { formatRoundedNumber } from '../../../utils/displayNumber';
import { GameButton } from '../../ui';
import AreaTaskPlan from './AreaTaskPlan';
import TaskPanel from './TaskPanel';

const formatArea = (size) => `${formatRoundedNumber(size)} km²`;
const signed = (size) => `${size > 0 ? '+' : '−'}${formatArea(Math.abs(size))}`;

// Nove granice (REQ-SW-1434): koliko ko dobija i gubi, ko zbog toga kreće i jedna potvrda za sve.
function BorderTask({ work, borders, isSaving }) {
  const { formations, back, panelRef } = work;
  const { apply, heldShare, isDragging, isReady, limitedName, plan, stepCount, undo } = borders;
  const count = plan?.moves.length ?? 0;
  const moving = plan ? { ...plan, groups: plan.groups.map((group) => ({ ...group, units: group.units.filter((unit) => unit.order) })).filter((group) => group.units.length) } : null;
  return (
    <TaskPanel ref={panelRef} task="borders" className="ks-army-map-plan is-area" title="Nove granice" backLabel={formations.summary.roots.length ? 'Izbor' : 'Formacije'} onBack={back}
      note="Ništa ne kreće dok ne potvrdiš. Možeš pomjeriti još neku granicu."
      footer={(
        <>
          {count ? <small>Jedinice kreću na kraju poteza, a boja na karti se mijenja kako stižu. General može kasnije da ih pomjeri.</small> : null}
          <GameButton disabled={isDragging} title="Vrati granicu gdje je bila prije posljednjeg pomjeranja" onClick={undo}>{stepCount > 1 ? 'Poništi zadnje' : 'Poništi'}</GameButton>
          {stepCount > 1 ? <GameButton disabled={isDragging} onClick={back}>Odustani</GameButton> : null}
          <GameButton variant="primary" disabled={isSaving || isDragging || !isReady || !stepCount} onClick={apply}>{count ? `Potvrdi granice (${count})` : 'Potvrdi granice'}</GameButton>
        </>
      )}>
      {plan?.changes.length ? (
        <table className="ks-task-outcome">
          <thead><tr><th scope="col">Formacija</th><th scope="col">Novi prostor</th><th scope="col">Razlika</th></tr></thead>
          <tbody>
            {plan.changes.map(({ id, name, color, before, after }) => (
              <tr key={id}>
                <th scope="row" title={name}><span className="ks-army-map-color" style={{ background: color }} aria-hidden="true" />{name}</th>
                <td>{formatArea(after)}</td>
                <td>{after === before ? '—' : signed(after - before)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {limitedName ? <p className="is-warn" role="status">Granica ne može dalje: {limitedName} mora zadržati prostor za svoje jedinice.</p> : null}
      {moving?.changes.length ? <AreaTaskPlan plan={moving} row={{ id: null }} /> : null}
      {heldShare !== null && heldShare < 0.9 && plan?.changes.length ? <p className="ks-task-guide">Kada jedinice stignu, formacije će držati oko {Math.round(heldShare * 100)}% ovih prostora. Ostatak drže susjedne, jer su im jedinice bliže.</p> : null}
    </TaskPanel>
  );
}

export default BorderTask;
