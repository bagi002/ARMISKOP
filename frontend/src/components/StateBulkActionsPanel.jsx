import StateDevelopmentActions from './state/StateDevelopmentActions';

// GM koristi iste obracune i forme kao sekcije Gradovi i Fabrike.
function StateBulkActionsPanel(props) {
  return <div className="state-bulk-grid">
    <StateDevelopmentActions kind="infrastructure" {...props} />
    <StateDevelopmentActions kind="factory" {...props} />
  </div>;
}

export default StateBulkActionsPanel;
