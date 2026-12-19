// Kontekst, tipovi i prioritet prijave iz menija pauze (REQ-SW-636 / REQ-SW-724).

const FEEDBACK_TYPES = Object.freeze([
  { key: 'bug', label: 'Bug', detail: 'Greška → GitHub type Bug', githubType: 'Bug' },
  { key: 'improvement', label: 'Unapređenje', detail: 'Postojeće bolje → Feature', githubType: 'Feature' },
  { key: 'suggestion', label: 'Predlog', detail: 'Nova ideja → Task', githubType: 'Task' }
]);

const FEEDBACK_PRIORITIES = Object.freeze([
  { key: 'Urgent', label: 'Urgent' },
  { key: 'High', label: 'High' },
  { key: 'Medium', label: 'Medium' },
  { key: 'Small', label: 'Small' }
]);

// Prazna prijava; nacrt se čuva u meniju pauze dok je pauza otvorena (REQ-SW-1092).
const EMPTY_FEEDBACK = Object.freeze({ type: 'bug', priority: 'Medium', title: '', problem: '', solution: '' });

function capturePauseContext(pathname, search = '', openedAt = new Date().toISOString()) {
  const pagePath = `${pathname || '/'}${search || ''}`;
  const match = String(pathname || '').match(/^\/simulations\/(\d+)(?:\/|$)/);
  return {
    pagePath,
    simulationId: match ? Number(match[1]) : null,
    openedAt
  };
}

export { EMPTY_FEEDBACK, FEEDBACK_PRIORITIES, FEEDBACK_TYPES, capturePauseContext };
