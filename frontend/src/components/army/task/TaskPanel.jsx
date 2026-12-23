import { forwardRef } from 'react';

// Okvir jedine ploče desno u Rasporedu (REQ-SW-1417): povratak na prethodni posao, naziv sadašnjeg, sadržaj i potvrda.
// Okvir je isti za svaki posao, pa igrač uvijek na istom mjestu vidi gdje je i kako se vraća.
const TaskPanel = forwardRef(function TaskPanel({ task, label, title, note = null, backLabel = '', onBack = null, aside = null, footer = null, className = '', children }, ref) {
  return (
    <section ref={ref} tabIndex={-1} className={`ks-panel ks-task is-${task} ${className}`} aria-label={label ?? title}>
      {onBack || aside ? (
        <nav aria-label="Povratak">
          {onBack ? <button type="button" className="ks-task-back" onClick={onBack}><span aria-hidden="true">‹</span><span>{backLabel}</span></button> : <span />}
          {aside}
        </nav>
      ) : null}
      <header>
        <h2 title={typeof title === 'string' ? title : undefined}>{title}</h2>
        {note ? <p>{note}</p> : null}
      </header>
      <div className="ks-task-body">{children}</div>
      {footer ? <footer>{footer}</footer> : null}
    </section>
  );
});

export default TaskPanel;
