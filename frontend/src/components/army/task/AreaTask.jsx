import { describeSelection } from '../../../utils/armyFormationBoardUi';
import { GameButton } from '../../ui';
import AreaTaskPlan from './AreaTaskPlan';
import TaskPanel from './TaskPanel';

const STEPS = Object.freeze(['Zaokruži prostor', 'Provjeri i potvrdi']);

function describeStatus({ total, inside, coming }) {
  const onPlace = inside === total ? `Svih ${total} jedinica je u zadatom prostoru.` : `U zadatom prostoru: ${inside} od ${total} jedinica.`;
  return coming ? `${onPlace} Na putu u njega: ${coming}.` : onPlace;
}

function Steps({ at }) {
  return (
    <ol className="ks-task-steps" aria-label="Koraci">
      {STEPS.map((step, index) => <li key={step} aria-current={index === at ? 'step' : undefined} className={index < at ? 'is-done' : undefined}><span>{index < at ? '✓' : index + 1}</span>{step}</li>)}
    </ol>
  );
}

// Čiji su isprekidani prostori na karti dok se crta (REQ-SW-1515).
function PeerAreas({ peers }) {
  if (!peers.length) return <p className="ks-task-guide">Nijedna druga formacija istog ranga nema zadat prostor.</p>;
  return (
    <div className="ks-task-peers">
      <p>Isprekidano na karti: već zadati prostori istog ranga</p>
      <ul>{peers.map(({ id, name, color }) => <li key={id}><span aria-hidden="true" style={{ background: color }} />{name}</li>)}</ul>
    </div>
  );
}

const resolveApplyLabel = (plan) => (plan.moves.length ? `Rasporedi jedinice (${plan.moves.length})` : 'Zadaj prostor');

// Prostor formacije (REQ-SW-1377, REQ-SW-1417): crtanje na karti, provjera mjesta svake jedinice i jedna potvrda, ili stanje
// već zadatog prostora sa novim rasporedom, novom granicom i uklanjanjem.
function AreaTask({ work, area, isSaving }) {
  const { apply, draw, isDrawing, message, peers, plan, redeploy, remove, row, status } = area;
  const { formations, back, panelRef } = work;
  const isBusy = isSaving || formations.mapUnits.isBusy;
  const frame = { ref: panelRef, task: 'area', backLabel: 'Izbor', onBack: back, note: describeSelection(formations.index, formations.summary.roots) };
  if (isDrawing) {
    return (
      <TaskPanel {...frame} title="Zadaj prostor" footer={<GameButton onClick={back}>Odustani</GameButton>}>
        <Steps at={0} />
        <p>Jedinice se same rasporede po prostoru koji zaokružiš na karti. Ništa ne kreće dok ne pregledaš raspored i ne potvrdiš ga.</p>
        <PeerAreas peers={peers} />
        {message ? <p className="is-warn" role="status">{message}</p> : null}
      </TaskPanel>
    );
  }
  if (plan) {
    const canApply = plan.hasTerritory && (plan.moves.length || !plan.usesSaved);
    return (
      <TaskPanel {...frame} className="ks-army-map-plan is-area" label="Raspored po prostoru" title={plan.usesSaved ? 'Rasporedi ponovo' : 'Zadaj prostor'}
        footer={(
          <>
            {plan.moves.length ? <small>Jedinice kreću na kraju poteza. General može kasnije da ih pomjeri.</small> : null}
            <GameButton onClick={draw}>Nacrtaj ponovo</GameButton>
            <GameButton onClick={back}>Odustani</GameButton>
            {canApply ? <GameButton variant="primary" disabled={isBusy} onClick={apply}>{resolveApplyLabel(plan)}</GameButton> : null}
          </>
        )}>
        {plan.usesSaved ? null : <Steps at={1} />}
        <AreaTaskPlan plan={plan} row={row} />
      </TaskPanel>
    );
  }
  return (
    <TaskPanel {...frame} title="Prostor">
      <p>{describeStatus(status)}</p>
      <p className="ks-task-guide">Isprekidana linija je prostor koji si zadao. Obojeno je ono što formacija sada drži, a mijenja se kako jedinice stižu.</p>
      <div className="ks-task-buttons">
        <GameButton disabled={isBusy} title="Vidi ko nije na svom mjestu i vrati ga" onClick={redeploy}>Rasporedi ponovo</GameButton>
        <GameButton disabled={isBusy} title="Zaokruži novu granicu na karti" onClick={draw}>Promijeni prostor</GameButton>
        <GameButton variant="ghost" disabled={isBusy} title="Jedinice ostaju gdje jesu" onClick={remove}>Ukloni prostor</GameButton>
      </div>
      {message ? <p className="is-warn" role="status">{message}</p> : null}
    </TaskPanel>
  );
}

export default AreaTask;
