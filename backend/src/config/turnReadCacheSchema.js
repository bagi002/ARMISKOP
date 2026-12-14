// Zavisnosti tabela za kes citanja u potezu (REQ-SW-791): koje tabele moze promijeniti jedna naredba upisa.
// Graf se gradi iz stvarne seme baze: strani kljucevi sa akcijom (CASCADE, SET NULL...) i tabele koje pominje triger.
// Sve sto se ne moze pouzdano prepoznati vraca null, a pozivalac tada brise cijeli kes.
const OBJECTS_SQL = `
  SELECT type, name, tbl_name, sql FROM sqlite_master
  UNION ALL
  SELECT type, name, tbl_name, sql FROM sqlite_temp_master;
`;
const FOREIGN_KEYS_SQL = `
  SELECT m.name AS child, f."table" AS parent, f.on_update, f.on_delete
  FROM sqlite_master m, pragma_foreign_key_list(m.name) f
  WHERE m.type = 'table';
`;
const WRITE_TARGET =
  /^\s*(?:INSERT(?:\s+OR\s+(\w+))?\s+INTO|(REPLACE)\s+INTO|UPDATE(?:\s+OR\s+(\w+))?|(DELETE)\s+FROM)\s+["`[]?(\w+)\b["`\]]?(?!["`\]]?\s*\.)/i;
const TRANSACTION_ONLY = /^\s*(?:BEGIN|COMMIT|END|SAVEPOINT|RELEASE)\b/i;
const PASSIVE_ACTIONS = new Set(['NO ACTION', 'RESTRICT']);

function extractWords(sql) {
  return new Set(String(sql ?? '').toLowerCase().match(/\w+/g) ?? []);
}

function addEdge(edges, from, edge) {
  if (!edges.has(from)) edges.set(from, []);
  edges.get(from).push(edge);
}

function buildEdges(objects, foreignKeys, tables) {
  const edges = new Map();
  for (const key of foreignKeys) {
    const parent = key.parent.toLowerCase();
    const to = key.child.toLowerCase();
    // Kaskadno brisanje brise i djecu djeteta; SET NULL / SET DEFAULT i ON UPDATE samo mijenjaju dijete.
    if (!PASSIVE_ACTIONS.has(key.on_delete)) {
      addEdge(edges, parent, { to, when: 'delete', deletes: key.on_delete === 'CASCADE' });
    }
    if (!PASSIVE_ACTIONS.has(key.on_update)) addEdge(edges, parent, { to, when: 'any', deletes: false });
  }
  for (const trigger of objects.filter((object) => object.type === 'trigger')) {
    const words = extractWords(trigger.sql);
    const deletes = words.has('delete') || words.has('replace');
    for (const to of tables) {
      if (words.has(to)) addEdge(edges, trigger.tbl_name.toLowerCase(), { to, when: 'any', deletes });
    }
  }
  return edges;
}

function collectAffected(edges, table, deletes) {
  const seen = new Set();
  const queue = [{ table, deletes }];
  while (queue.length > 0) {
    const current = queue.pop();
    const key = `${current.table}:${current.deletes}`;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const edge of edges.get(current.table) ?? []) {
      if (edge.when === 'any' || current.deletes) queue.push({ table: edge.to, deletes: edge.deletes });
    }
  }
  return [...new Set([...seen].map((key) => key.slice(0, key.lastIndexOf(':'))))];
}

// readRows(sql) cita direktno iz baze, mimo kesa. Pogledi (VIEW) kriju tabele, pa se sa njima graf ne koristi.
async function loadTurnReadSchema(readRows) {
  const objects = await readRows(OBJECTS_SQL);
  if (objects.some((object) => object.type === 'view')) return null;
  const tables = new Set(objects.filter((object) => object.type === 'table').map((object) => object.name.toLowerCase()));
  const edges = buildEdges(objects, await readRows(FOREIGN_KEYS_SQL), tables);
  const memo = new Map();

  return {
    tables,
    affectedBy(table, deletes) {
      if (!tables.has(table)) return null;
      const key = `${table}:${deletes}`;
      if (!memo.has(key)) memo.set(key, collectAffected(edges, table, deletes));
      return memo.get(key);
    }
  };
}

// { none } - naredba ne mijenja podatke; { table, deletes } - poznat cilj; { all } - sve ostalo.
function parseWrite(query) {
  if (TRANSACTION_ONLY.test(query)) return { none: true };
  const match = WRITE_TARGET.exec(query);
  if (!match) return { all: true };
  const conflict = (match[1] ?? match[3] ?? '').toUpperCase();
  return { table: match[5].toLowerCase(), deletes: Boolean(match[2] || match[4]) || conflict === 'REPLACE' };
}

export { extractWords, loadTurnReadSchema, parseWrite };
