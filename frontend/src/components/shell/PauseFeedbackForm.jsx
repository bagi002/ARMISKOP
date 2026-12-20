import { useEffect, useState } from 'react';
import { submitFeedback } from '../../api/feedbackApi';
import { readConsoleRingBuffer } from '../../utils/consoleRingBuffer';
import { EMPTY_FEEDBACK, FEEDBACK_PRIORITIES, FEEDBACK_TYPES } from '../../utils/feedbackUi';
import GameButton from '../ui/GameButton';

// Forma korisnicke podrske u meniju pauze (REQ-SW-636/724); bugovi nose i isjecak konzole.
// Nacrt drži meni pauze, pa "Nazad" ili Esc ne brišu upisan tekst dok je pauza otvorena (REQ-SW-1092).
function PauseFeedbackForm({ pageContext, draft = EMPTY_FEEDBACK, onDraftChange, onBack, desk = false }) {
  const [status, setStatus] = useState({ tone: null, message: '' });
  const [busy, setBusy] = useState(false);
  const form = draft;

  useEffect(() => {
    function onKey(event) {
      if (event.key !== 'Escape' || event.repeat || event.defaultPrevented || busy) return;
      event.preventDefault();
      onBack();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onBack]);

  function setField(key, value) {
    onDraftChange?.({ ...form, [key]: value });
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
        : (data.relativePath ? `Sačuvano: ${data.relativePath}` : 'Prijava je sačuvana.');
      setStatus({ tone: 'ok', message: issueRef });
      onDraftChange?.(EMPTY_FEEDBACK);
    } catch (error) {
      setStatus({ tone: 'error', message: `${error.message ?? 'Prijava nije poslata.'} Tekst je sačuvan, pokušaj ponovo.` });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="gs-feedback" aria-labelledby="gs-feedback-title">
      <header className="gs-feedback-head">
        <h2 id="gs-feedback-title" className="gs-pause-title">Podrška</h2>
        <p className="so-note">
          {desk ? 'Otvoreno sa stranice ' : 'Stranica: '}
          <code>{pageContext?.pagePath ?? '/'}</code>
        </p>
      </header>
      <form className="co-form gs-feedback-form" onSubmit={onSubmit}>
        <div className="gs-feedback-body">
          <fieldset className="gs-feedback-types">
            <legend>Vrsta prijave</legend>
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
          </fieldset>
          <fieldset className="gs-feedback-types">
            <legend>Prioritet</legend>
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
          </fieldset>
          <div className="co-fields gs-feedback-fields">
            <label>
              Naslov
              <input
                name="feedback-title"
                autoComplete="off"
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
                name="feedback-problem"
                value={form.problem}
                onChange={(event) => setField('problem', event.target.value)}
                rows={4}
                maxLength={4000}
                required
              />
            </label>
            <label className="gs-feedback-wide">
              Predlog rješenja
              <textarea
                name="feedback-solution"
                value={form.solution}
                onChange={(event) => setField('solution', event.target.value)}
                rows={3}
                maxLength={4000}
              />
            </label>
          </div>
          {status.message ? (
            <p className={`so-note${status.tone === 'error' ? ' is-error' : ''}`} role={status.tone === 'error' ? 'alert' : 'status'}>
              {status.message}
            </p>
          ) : null}
        </div>
        <div className="co-actions">
          <GameButton type="button" variant="ghost" onClick={onBack} disabled={busy} shortcut="Esc">Nazad</GameButton>
          <GameButton type="submit" variant="primary" disabled={busy}>{busy ? 'Šaljem…' : 'Pošalji prijavu'}</GameButton>
        </div>
      </form>
    </section>
  );
}

export default PauseFeedbackForm;
