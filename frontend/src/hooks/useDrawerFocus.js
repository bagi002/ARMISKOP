import { useEffect, useRef } from 'react';
import { bindDrawerFocus } from '../utils/drawerFocusUi';

function useDrawerFocus(isOpen, onClose) {
  const drawerRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen || !drawerRef.current) return undefined;
    return bindDrawerFocus(document, drawerRef.current, () => onCloseRef.current?.());
  }, [isOpen]);

  return drawerRef;
}

export default useDrawerFocus;
