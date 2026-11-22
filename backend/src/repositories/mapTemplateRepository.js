import { all, run } from '../config/database.js';

// Moje mape (REQ-SW-585). ID u katalogu je "moja-<id>"; payload_json je cijeli sablon MapTemplate v1.
const CUSTOM_PREFIX = 'moja-';

function toCatalogId(rowId) {
  return `${CUSTOM_PREFIX}${rowId}`;
}

function parseCatalogId(mapId) {
  const match = /^moja-(\d+)$/.exec(String(mapId ?? ''));
  return match ? Number(match[1]) : null;
}

function mapRow(row) {
  return {
    rowId: Number(row.id),
    template: { ...JSON.parse(row.payload_json), id: toCatalogId(row.id) },
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

async function listCustomTemplates() {
  const rows = await all('SELECT * FROM map_templates ORDER BY updated_at DESC, id DESC;');
  return rows.map(mapRow);
}

async function findCustomTemplate(rowId) {
  const [row] = await all('SELECT * FROM map_templates WHERE id = ?;', [rowId]);
  return row ? mapRow(row) : null;
}

async function insertCustomTemplate(template) {
  const result = await run(
    'INSERT INTO map_templates (name, description, payload_json, generator_version) VALUES (?, ?, ?, ?);',
    [template.name, template.description ?? '', JSON.stringify(template), template.generatorVersion]
  );
  return Number(result.lastID);
}

async function updateCustomTemplate(rowId, template) {
  const result = await run(
    `UPDATE map_templates SET name = ?, description = ?, payload_json = ?, generator_version = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?;`,
    [template.name, template.description ?? '', JSON.stringify(template), template.generatorVersion, rowId]
  );
  return Number(result.changes) === 1;
}

async function deleteCustomTemplate(rowId) {
  const result = await run('DELETE FROM map_templates WHERE id = ?;', [rowId]);
  return Number(result.changes) === 1;
}

export {
  deleteCustomTemplate,
  findCustomTemplate,
  insertCustomTemplate,
  listCustomTemplates,
  parseCatalogId,
  toCatalogId,
  updateCustomTemplate
};
