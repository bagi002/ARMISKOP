import { StyleScope } from '../komanda';

function WorldDirectoryScope({ children, record = false }) {
  return <StyleScope className={record ? 'ks-world-record-screen' : 'ks-world-directory-screen'}>{children}</StyleScope>;
}

export default WorldDirectoryScope;
