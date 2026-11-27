const LABELS = { open: 'Open', 'in-progress': 'In progress', closed: 'Closed' };
const TYPE_LABELS = { bug: 'Bug', improvement: 'Unapređenje', suggestion: 'Predlog' };

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function typeBadge(type) {
  return `<span class="type type-${esc(type)}">${esc(TYPE_LABELS[type] ?? type)}</span>`;
}

function section(title, body) {
  if (!body) return '';
  return `<div class="section"><h3>${esc(title)}</h3><pre>${esc(body)}</pre></div>`;
}

function actionForms(ticket) {
  if (ticket.status === 'closed') return '';
  const moveBlock = ticket.status === 'open'
    ? `<div class="actions">
        <label>Opis za in-progress (analiza / razjašnjenje)
          <textarea id="moveNote" placeholder="Kratko: šta fali ili šta predlažeš"></textarea>
        </label>
        <div class="row">
          <button type="button" class="btn" id="moveBtn">Premjesti u In progress</button>
        </div>
      </div>`
    : '';
  const resolveBlock = ticket.status === 'in-progress' || ticket.status === 'open'
    ? `<div class="actions">
        <label>Opis / napomena
          <textarea id="noteText" placeholder="Odobrenje, dodatni kontekst…">${esc(ticket.approval || '')}</textarea>
        </label>
        <div class="row">
          <button type="button" class="btn" id="noteBtn">Sačuvaj napomenu</button>
        </div>
        <label>Sta je uradjeno (obavezno za zatvaranje)
          <textarea id="resolutionText" placeholder="- Uzrok: …&#10;- Fix: …"></textarea>
        </label>
        <div class="row">
          <button type="button" class="btn btn-primary" id="resolveBtn">Potvrdi rješenje → Closed</button>
        </div>
        <p class="error" id="actionError" hidden></p>
      </div>`
    : '';
  return moveBlock + resolveBlock;
}

function renderCounts(el, board, statuses) {
  const counts = board?.counts ?? {};
  el.innerHTML = statuses.map((status) => `
    <div class="chip"><strong>${counts[status] ?? 0}</strong><span>${LABELS[status]}</span></div>
  `).join('');
}

function renderTabs(el, board, statuses, active) {
  el.innerHTML = statuses.map((status) => `
    <button type="button" class="tab" role="tab" data-status="${status}"
      aria-selected="${active === status}">${LABELS[status]} (${board?.counts?.[status] ?? 0})</button>
  `).join('');
}

function renderList(el, tickets, selected) {
  if (!tickets.length) {
    el.innerHTML = '<p class="empty">Nema prijava u ovom statusu.</p>';
    return;
  }
  el.innerHTML = tickets.map((ticket) => {
    const current = selected?.fileName === ticket.fileName && selected?.status === ticket.status;
    return `
      <button type="button" class="ticket" data-file="${esc(ticket.fileName)}" data-status="${esc(ticket.status)}"
        aria-current="${current ? 'true' : 'false'}">
        <p class="ticket-title">${typeBadge(ticket.type)}${esc(ticket.title)}</p>
        <p class="ticket-meta"><code>${esc(ticket.pagePath)}</code></p>
        <p class="preview">${esc(ticket.problemPreview || '—')}</p>
      </button>`;
  }).join('');
}

function renderDetail(el, ticket) {
  if (!ticket) {
    el.innerHTML = '<p class="muted">Izaberi tiket da vidiš opis.</p>';
    return;
  }
  el.innerHTML = `
    <h2>${typeBadge(ticket.type)}${esc(ticket.title)}</h2>
    <dl>
      <dt>Status</dt><dd>${esc(LABELS[ticket.status] ?? ticket.status)}</dd>
      <dt>Fajl</dt><dd><code>${esc(ticket.fileName)}</code></dd>
      <dt>Stranica</dt><dd><code>${esc(ticket.pagePath)}</code></dd>
      <dt>Datum</dt><dd>${esc(ticket.createdAt || '—')}</dd>
      <dt>Simulacija</dt><dd>${esc(ticket.simulationId ?? '—')}</dd>
    </dl>
    ${section('Problem', ticket.problem)}
    ${section('Predlog rješenja', ticket.solution)}
    ${section('Potrebna razjašnjenja', ticket.clarifications)}
    ${section('Analiza', ticket.analysis)}
    ${section('Odobrenje / napomena', ticket.approval)}
    ${section('Povezani tiket', ticket.related)}
    ${section('Zašto prvi fix nije držao', ticket.regressionWhy)}
    ${section('Šta je urađeno', ticket.done)}
    ${section('Konzola', ticket.consoleLog)}
    ${actionForms(ticket)}
  `;
}

export { LABELS, esc, renderCounts, renderDetail, renderList, renderTabs };
