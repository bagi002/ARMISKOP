import { useEffect, useState } from 'react';

function ArmyWeaponRetireModal({ isOpen, stack, isSaving, errorMessage, onClose, onSubmit }) {
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!isOpen || !stack) {
      return;
    }

    setQuantity(stack.quantity ?? 1);
  }, [isOpen, stack]);

  if (!isOpen || !stack) {
    return null;
  }

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit({ quantity: Number(quantity) });
  };

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section
        className="panel-card modal-card army-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Povlacenje naoruzanja"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>Povuci naoruzanje iz upotrebe</h2>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>
            Zatvori
          </button>
        </div>

        <form className="simulation-form" onSubmit={handleSubmit}>
          <p className="muted-text">
            {stack.name} ({stack.categoryLabel}) - trenutno stanje: <strong>{(stack.quantity ?? 0).toLocaleString('sr-RS')}</strong>
          </p>

          <div className="form-grid army-modal-grid">
            <label>
              Kolicina za povlacenje
              <input type="number" min={1} max={stack.quantity} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
            </label>
          </div>

          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

          <div className="form-actions">
            <button type="submit" className="button secondary" disabled={isSaving}>
              {isSaving ? 'Cuvanje...' : 'Povuci iz upotrebe'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default ArmyWeaponRetireModal;
