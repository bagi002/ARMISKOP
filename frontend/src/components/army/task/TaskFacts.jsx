// Brojevi izbora ili cijele vojske u jednom redu ispod naslova ploče (REQ-SW-1417).
function TaskFacts({ facts }) {
  return <dl className="ks-task-facts">{facts.filter(Boolean).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

export default TaskFacts;
