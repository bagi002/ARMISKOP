import { StyleScope } from '../komanda';
import { usePublishDeskShell } from '../../hooks/useShellStyle';

function WorldDirectoryScope({ desk, children, record = false }) {
  usePublishDeskShell(desk);
  return <StyleScope active={desk} className={desk ? (record ? 'ks-world-record-screen' : 'ks-world-directory-screen') : ''}>{children}</StyleScope>;
}

export default WorldDirectoryScope;
