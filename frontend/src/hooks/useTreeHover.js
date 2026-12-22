import { useEffect, useRef, useState } from 'react';

const HOVER_DELAY_MS = 650;

// Okvir sa brojevima (REQ-SW-1370) čeka da pokazivač zastane, da prelazak preko stabla ne pali okvire redom. Pritisak na
// karticu ga gasi do sljedećeg dolaska, jer tada počinje izbor ili prevlačenje.
function useTreeHover() {
  const [active, setActive] = useState(null);
  const timerRef = useRef(null);
  const hide = () => {
    clearTimeout(timerRef.current);
    setActive(null);
  };
  useEffect(() => () => clearTimeout(timerRef.current), []);
  const getSourceProps = (row) => ({
    onMouseEnter: (event) => {
      const element = event.currentTarget;
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setActive({ row, box: element.getBoundingClientRect() }), HOVER_DELAY_MS);
    },
    onMouseLeave: hide,
    onMouseDown: hide
  });
  return { active, hide, getSourceProps };
}

export default useTreeHover;
