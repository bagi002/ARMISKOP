import {
  esc,
  renderCounts,
  renderDetail,
  renderList,
  renderTabs
} from './boardRender.js';

const STATUSES = ['open', 'in-progress', 'closed'];

const state = {
  board: null,
  status: 'open',
  selected: null,
  ticket: null
};

const el = {
  github: document.getElementById('github'),
  counts: document.getElementById('counts'),
  tabs: document.getElementById('tabs'),
  list: document.getElementById('list'),
  detail: document.getElementById('detail'),
  refreshBtn: document.getElementById('refreshBtn')
};

function renderGithub(node, github) {
  if (!node) return;
  if (!github) {
    node.innerHTML = '<p class="muted">GitHub Issues nisu dostupni.</p>';
    return;
  }
  if (github.error) {
    node.innerHTML = `<p class="error">GitHub: ${esc(github.error)}</p>`;
    return;
  }
  const issues = github.issues ?? [];
  const repo = github.repo ? `https://github.com/${esc(github.repo)}/issues` : '#';
  const rows = issues.length
    ? `<ul class="gh-list">${issues.map((issue) => `
        <li><a href="${esc(issue.url)}" target="_blank" rel="noreferrer">#${issue.number}</a>
          ${esc(issue.title)}</li>`).join('')}</ul>`
    : '<p class="muted">Nema otvorenih GitHub Issues.</p>';
  node.innerHTML = `
    <div class="gh-head">
      <strong>GitHub Issues (izvor istine)</strong>
      <a class="btn" href="${repo}" target="_blank" rel="noreferrer">Otvori na GitHubu</a>
    </div>
    ${rows}`;
}

async function api(path, options) {
  const response = await fetch(`/api/feedback${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || `HTTP ${response.status}`);
  return body.data;
}

function paint() {
  renderGithub(el.github, state.board?.github);
  renderCounts(el.counts, state.board, STATUSES);
  renderTabs(el.tabs, state.board, STATUSES, state.status);
  renderList(el.list, state.board?.tickets?.[state.status] ?? [], state.selected);
  renderDetail(el.detail, state.ticket);
}

async function loadBoard() {
  state.board = await api('');
  if (!state.board.tickets[state.status]?.length) {
    const first = STATUSES.find((status) => state.board.tickets[status]?.length);
    if (first) state.status = first;
  }
  paint();
}

async function selectTicket(status, fileName) {
  state.selected = { status, fileName };
  state.ticket = await api(`/${encodeURIComponent(status)}/${encodeURIComponent(fileName)}`);
  paint();
}

function showActionError(message) {
  const node = document.getElementById('actionError');
  if (!node) return;
  node.hidden = !message;
  node.textContent = message || '';
}

el.refreshBtn.addEventListener('click', async () => {
  await loadBoard();
  if (!state.selected) return;
  try {
    await selectTicket(state.selected.status, state.selected.fileName);
  } catch {
    state.selected = null;
    state.ticket = null;
    paint();
  }
});

el.tabs.addEventListener('click', (event) => {
  const button = event.target.closest('[data-status]');
  if (!button) return;
  state.status = button.dataset.status;
  state.selected = null;
  state.ticket = null;
  paint();
});

el.list.addEventListener('click', async (event) => {
  const button = event.target.closest('.ticket');
  if (!button) return;
  try {
    await selectTicket(button.dataset.status, button.dataset.file);
  } catch (error) {
    el.detail.innerHTML = `<p class="error">${esc(error.message)}</p>`;
  }
});

el.detail.addEventListener('click', async (event) => {
  const ticket = state.ticket;
  if (!ticket) return;
  const base = `/${encodeURIComponent(ticket.status)}/${encodeURIComponent(ticket.fileName)}`;
  try {
    if (event.target.id === 'moveBtn') {
      const note = document.getElementById('moveNote')?.value ?? '';
      const updated = await api(`${base}/move`, {
        method: 'POST',
        body: JSON.stringify({ to: 'in-progress', note })
      });
      state.status = 'in-progress';
      await loadBoard();
      await selectTicket(updated.status, updated.fileName);
      return;
    }
    if (event.target.id === 'noteBtn') {
      const note = document.getElementById('noteText')?.value ?? '';
      state.ticket = await api(`${base}/note`, {
        method: 'POST',
        body: JSON.stringify({ note })
      });
      paint();
      return;
    }
    if (event.target.id === 'resolveBtn') {
      const resolution = document.getElementById('resolutionText')?.value ?? '';
      const updated = await api(`${base}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ resolution })
      });
      state.status = 'closed';
      await loadBoard();
      await selectTicket(updated.status, updated.fileName);
    }
  } catch (error) {
    showActionError(error.message);
  }
});

loadBoard().catch((error) => {
  el.list.innerHTML = `<p class="error">${esc(error.message)}</p>`;
});
