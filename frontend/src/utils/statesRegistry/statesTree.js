import { sortRows } from '../uiKit.js';

// Redovi registra država (REQ-SW-1442, Issue #897): republike stoje pod svojom konfederacijom i kad je sklopljena, pa
// ih nijedno sortiranje ne razdvaja. Isto sortiranje važi i unutar grupe.
const parentKey = (state) => (state.isConfederation || !state.confederationId ? null : String(state.confederationId));

// `rows` su države koje odgovaraju filterima; `all` sve koje igrač vidi. Pretraga otvara grupu i dodaje konfederaciju
// nađene republike, a bez nje se republika čija konfederacija nije u spisku prikazuje samostalno.
function buildStateRows({ rows, all, columns, sort, openIds = new Set(), isSearching = false }) {
  const matched = new Set(rows.map((state) => String(state.id)));
  const byId = new Map(all.map((state) => [String(state.id), state]));
  const context = isSearching
    ? [...new Set(rows.map(parentKey))].filter((key) => key && !matched.has(key) && byId.has(key)).map((key) => byId.get(key)) : [];
  const listed = [...rows, ...context];
  const listedIds = new Set(listed.map((state) => String(state.id)));
  const members = new Map();
  const heads = [];
  listed.forEach((state) => {
    const key = parentKey(state);
    if (key && listedIds.has(key)) members.set(key, [...(members.get(key) ?? []), state]);
    else heads.push(state);
  });
  return sortRows(heads, columns, sort).flatMap((state) => {
    const key = String(state.id);
    const own = members.get(key) ?? [];
    const isOpen = own.length > 0 && (isSearching || openIds.has(key));
    const head = { ...state, groupSize: own.length, isGroupOpen: isOpen, isContext: !matched.has(key) };
    return isOpen ? [head, ...sortRows(own, columns, sort).map((member) => ({ ...member, isGroupMember: true }))] : [head];
  });
}

export { buildStateRows, parentKey };
