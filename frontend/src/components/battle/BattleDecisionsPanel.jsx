import { GameButton, GamePanel, useConfirm } from '../ui';

function Decision({ decision, isBusy, onWithdraw, onConclude }) {
  const confirm = useConfirm();
  const run = async () => {
    if (decision.kind === 'withdraw') onWithdraw();
    if (decision.kind === 'conclude' && await confirm({ title: 'Završi bitku', message: decision.consequence, confirmLabel: 'Završi', tone: 'red' })) onConclude();
  };
  return (
    <li className="br-decision">
      {decision.kind === 'link'
        ? <GameButton variant={decision.variant} size="small" to={decision.to}>{decision.label}</GameButton>
        : <GameButton variant={decision.variant} size="small" busy={isBusy} disabled={decision.disabled} onClick={run}>{decision.label}</GameButton>}
      <small>{decision.consequence}</small>
    </li>
  );
}

// Odluke bitke u jednom panelu (REQ-SW-627, REQ-SW-958): pojačaj, povuci se, završi i ponudi mir, sa posljedicom ispod dugmeta.
function BattleDecisionsPanel({ decisions, battle, isBusy, onWithdraw, onConclude }) {
  if (battle.status !== 'active') {
    return (
      <GamePanel className="br-decisions" eyebrow="Ishod" title={battle.outcomeLabel ?? 'Završena'}>
        <p className="so-note">{battle.completionReasonLabel ?? ''}{battle.isContact ? '' : ` · preneseno ${battle.territoryTransfer} km²`}. Završena bitka je samo za čitanje.</p>
      </GamePanel>
    );
  }
  return (
    <GamePanel className="br-decisions" eyebrow="Odluke" title="Šta mogu uraditi" accent="gold">
      {decisions.roles.length === 0 ? <p className="so-note">Posmatraš bitku: odluke donose strane u ratu.</p> : null}
      {decisions.roles.map((group) => (
        <section key={group.role} className={`br-decision-group is-${group.role}`}>
          <span className="ui-eyebrow">{group.label}</span>
          <ul>
            {group.decisions.map((decision) => (
              <Decision key={decision.key} decision={decision} isBusy={isBusy}
                onWithdraw={() => onWithdraw(group.role)} onConclude={() => onConclude(group.role)} />
            ))}
          </ul>
        </section>
      ))}
      {decisions.peace ? (
        <ul className="br-decision-peace">
          <li className="br-decision">
            <GameButton variant="ghost" size="small" to={decisions.peace.to}>Ponudi mir</GameButton>
            <small>{decisions.peace.consequence}</small>
          </li>
        </ul>
      ) : null}
    </GamePanel>
  );
}

export default BattleDecisionsPanel;
