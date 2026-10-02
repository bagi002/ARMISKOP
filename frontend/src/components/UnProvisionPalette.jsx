import { addProvisionItem, resolveProvisionItemBlocker, unProvisionGroups } from '../utils/simulationUnProvisionCatalogUi';

// Paleta "Dodaj odredbu": jednim klikom se dodaje pravilo, mera ili mandat (REQ-SW-204).
function UnProvisionPalette({ draft, mandateWarOptions, onDraftChange }) {
  return (
    <div className="un-provision-palette">
      {unProvisionGroups.map((group) => (
        <section key={group.key} className={`un-palette-group group-${group.key}`}>
          <h5>{group.title}</h5>
          <div className="un-palette-items">
            {group.items.map((item) => {
              const blocker = resolveProvisionItemBlocker(draft, item, mandateWarOptions);
              return (
                <button
                  key={item.id}
                  type="button"
                  className="un-palette-item"
                  disabled={Boolean(blocker)}
                  title={blocker || `Dodaj: ${item.label}`}
                  onClick={() => onDraftChange(addProvisionItem(draft, item))}
                >
                  <span aria-hidden="true">+</span> {item.label}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

export default UnProvisionPalette;
