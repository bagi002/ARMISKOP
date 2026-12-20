import { useReducer } from 'react';
import { useNavigate } from 'react-router-dom';
import { withReturnPath } from '../../utils/cityReturnPath';
import { GameButton } from '../ui';

// Kamera se osvježava u adresi linka bez ponovnog crtanja inspektora pri pomjeranju platna.
function MapDetailLink({ to, resolveReturnTo, children, ...props }) {
  const navigate = useNavigate();
  const [, refresh] = useReducer((value) => value + 1, 0);
  const currentUrl = () => withReturnPath(to, resolveReturnTo?.());
  const href = currentUrl();
  const open = (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
    const next = currentUrl();
    if (next === href) return;
    event.preventDefault();
    navigate(next);
  };
  return <GameButton {...props} to={href} onPointerEnter={refresh} onFocus={refresh} onClick={open}>{children}</GameButton>;
}

export default MapDetailLink;
