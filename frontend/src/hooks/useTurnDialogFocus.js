import { useEffect, useRef } from 'react';
import { bindTurnFocus } from '../utils/turnFocusUi';

// Fokus ekrana obrade i prelaznog ekrana dok su montirani (REQ-SW-1190).
function useTurnDialogFocus() {
  const dialogRef = useRef(null);
  useEffect(() => (dialogRef.current ? bindTurnFocus(document, dialogRef.current) : undefined), []);
  return dialogRef;
}

export default useTurnDialogFocus;
