import { describeDirectiveBrief, describeDirectiveWork, groupDirectives } from '../../../utils/mandateBriefUi';
import { GameButton } from '../../ui';
import DirectiveSwitch from '../directive/DirectiveSwitch';

function DirectiveRow({ option, selected, draft, plan, canEdit, busy, onSelect, onToggle }) {
  const { label, brief } = describeDirectiveBrief(option);
  const work = describeDirectiveWork(option, plan);
  return (
    <li>
      <GameButton aria-pressed={selected} data-directive={option.key} onClick={() => onSelect(option.key)}>
        <strong>{label}{draft ? <em> · nije sačuvano</em> : null}</strong>
        <span>{brief}</span>
        <small>{option.enabled ? [work.done, work.planned].filter(Boolean).join(' · ') : 'Isključena'}</small>
      </GameButton>
      {/* Uređivač ulaganja čuva cijelu smjernicu odjednom, pa se ona ne uključuje dok ima nesačuvanih izmjena. */}
      <DirectiveSwitch checked={option.enabled} label={`${label}: uključena`} disabled={!canEdit || busy || Boolean(draft && option.directiveMinistry)}
        onChange={(enabled) => onToggle(option.key, enabled)} />
    </li>
  );
}

// Smjernice ministra grupisane po poslu: šta radi, šta je uradila i šta planira (REQ-SW-1422).
function DirectiveList({ options, selectedKey, drafts, plan, canEdit, busy, onSelect, onToggle }) {
  return groupDirectives(options).map((group) => (
    <section key={group.label} className="ks-directive-group" aria-label={group.label}>
      <h5>{group.label}</h5>
      <ul>
        {group.items.map((option) => (
          <DirectiveRow key={option.key} option={option} selected={option.key === selectedKey} draft={drafts.has(option.key)}
            plan={option.directiveMinistry ? plan : null} canEdit={canEdit} busy={busy} onSelect={onSelect} onToggle={onToggle} />
        ))}
      </ul>
    </section>
  ));
}

export default DirectiveList;
