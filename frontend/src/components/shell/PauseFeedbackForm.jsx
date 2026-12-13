import { useEffect, useState } from 'react';
import { submitFeedback } from '../../api/feedbackApi';
import { readConsoleRingBuffer } from '../../utils/consoleRingBuffer';
import { FEEDBACK_PRIORITIES, FEEDBACK_TYPES } from '../../utils/feedbackUi';
import GameButton from '../ui/GameButton';

const EMPTY = { type: 'bug', priority: 'Medium', title: '', problem: '', solution: '' };

// Forma korisnicke podrske u meniju pauze (REQ-SW-636/724); bugovi nose i isjecak konzole.
function PauseFeedbackForm({ pageContext, onBack }) {
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState({ tone: null, message: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    function onKey(event) {
      if (event.key !== 'Escape' || busy) return;
      event.preventDefault();
      onBack();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onBack]);

  function setField(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setStatus({ tone: null, message: '' });
    try {
      const data = await submitFeedback({
        ...form,
        pagePath: pageContext?.pagePath ?? '/',
        simulationId: pageContext?.simulationId ?? null,
        consoleLog: form.type === 'bug' ? readConsoleRingBuffer() : ''
      });
      const issueRef = data.issueUrl
        ? `Issue #${data.issueNumber} (${data.issueType ?? ''}/${data.priority ?? form.priority}): ${data.issueUrl}`
        : (data.relativePath ? `Sacuvano: ${data.relativePath}` : 'Prijava sacuvana.');
      setStatus({ tone: 'ok', message: issueRef });
      setForm(EMPTY);
    } catch (error) {
      setStatus({ tone: 'error', message: error.message ?? 'Prijava nije poslata.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="gs-feedback" aria-labelledby="gs-feedback-title">
      <header className="gs-feedback-head">
        <h2 id="gs-feedback-title" className="gs-pause-title">Podrska</h2>
        <p className="so-note">
          Stranica:
          {' '}
          <code>{pageContext?.pagePath ?? '/'}</code>
        </p>
      </header>
      <form className="co-form gs-feedback-form" onSubmit={onSubmit}>
        <div className="gs-feedback-types" role="radiogroup" aria-label="Tip prijave">
          {FEEDBACK_TYPES.map((item) => (
            <label key={item.key} className={`gs-feedback-type${form.type === item.key ? ' is-on' : ''}`}>
              <input
                type="radio"
                name="feedback-type"
                value={item.key}
                checked={form.type === item.key}
                onChange={() => setField('type', item.key)}
              />
              <span>{item.label}</span>
              <small>{item.detail}</small>
            </label>
          ))}
        </div>
        <div className="gs-feedback-types" role="radiogroup" aria-label="Prioritet">
          {FEEDBACK_PRIORITIES.map((item) => (
            <label key={item.key} className={`gs-feedback-type${form.priority === item.key ? ' is-on' : ''}`}>
              <input
                type="radio"
                name="feedback-priority"
                value={item.key}
                checked={form.priority === item.key}
                onChange={() => setField('priority', item.key)}
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
        <div className="co-fields gs-feedback-fields">
          <label>
            Naslov
            <input
              value={form.title}
              onChange={(event) => setField('title', event.target.value)}
              maxLength={200}
              required
              autoFocus
            />
          </label>
          <label className="gs-feedback-wide">
            Opis problema
            <textarea
              value={form.problem}
              onChange={(event) => setField('problem', event.target.value)}
              rows={4}
              maxLength={4000}
              required
            />
          </label>
          <label className="gs-feedback-wide">
            Predlog resenja
            <textarea
              value={form.solution}
              onChange={(event) => setField('solution', event.target.value)}
              rows={3}
              maxLength={4000}
            />
          </label>
        </div>
        {status.message ? (
          <p className={`so-note${status.tone === 'error' ? ' is-error' : ''}`}>{status.message}</p>
        ) : null}
        <div className="co-actions">
          <GameButton type="button" variant="ghost" onClick={onBack} disabled={busy}>Nazad</GameButton>
          <GameButton type="submit" variant="primary" disabled={busy}>{busy ? 'Saljem…' : 'Posalji'}</GameButton>
        </div>
      </form>
    </section>
  );
}

export default PauseFeedbackForm;
