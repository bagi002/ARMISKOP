import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { addToast, removeToast } from '../../utils/uiKit';

const TOAST_DURATION_MS = 4500;
const ToastContext = createContext({ notify: () => {} });

// Obavjestenja dole desno: notify({ title, message, tone }); nestaju sama ili na "x" (REQ-SW-571).
function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => setToasts((list) => removeToast(list, id)), []);
  const notify = useCallback((toast) => {
    const id = nextId.current++;
    setToasts((list) => addToast(list, { ...toast, id }));
    setTimeout(() => dismiss(id), toast.duration ?? TOAST_DURATION_MS);
    return id;
  }, [dismiss]);
  const value = useMemo(() => ({ notify, dismiss }), [notify, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="ui-toasts" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`ui-toast tone-${toast.tone}`}>
            <div>
              {toast.title ? <strong>{toast.title}</strong> : null}
              {toast.message}
            </div>
            <button type="button" className="ui-modal-close" onClick={() => dismiss(toast.id)} aria-label="Zatvori obavjestenje">×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function useToast() {
  return useContext(ToastContext);
}

export { ToastProvider, useToast };
