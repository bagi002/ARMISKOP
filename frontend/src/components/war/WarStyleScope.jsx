import { StyleScope } from '../komanda';
import { usePublishDeskShell } from '../../hooks/useShellStyle';

function WarStyleScope({ desk, children }) {
  usePublishDeskShell(desk);
  return <StyleScope active={desk} className={desk ? 'ks-war-screen' : ''}>{children}</StyleScope>;
}

export default WarStyleScope;
