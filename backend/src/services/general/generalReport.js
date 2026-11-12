// Izvjestaj opcije generala (REQ-SW-391): radnje i preskoceno kao { text }.
function createGeneralReport(available = 0) {
  return { available, spent: 0, actions: [], skipped: [], unchanged: 0 };
}

async function attempt(report, text, work) {
  try {
    const result = await work();
    report.actions.push({ text });
    return result ?? true;
  } catch (error) {
    report.skipped.push({ text: `${text}: ${error.message}` });
    return null;
  }
}

function addSkipped(report, entries) {
  (entries ?? []).forEach((entry) => report.skipped.push({ text: typeof entry === 'string' ? entry : entry.text }));
}

function finalizeReport(report, notes = []) {
  notes.forEach((note) => report.skipped.push({ text: note }));
  if (report.unchanged > 0) report.actions.push({ text: `${report.unchanged} naredjenja ostaje isto` });
  const { unchanged: _unchanged, ...plan } = report;
  return plan;
}

export { addSkipped, attempt, createGeneralReport, finalizeReport };
