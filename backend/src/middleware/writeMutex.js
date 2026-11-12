let tail = Promise.resolve();

// Serijalizuje izmene: svi upiti dele jednu SQLite konekciju, pa se transakcije dva igraca ne smeju preplitati.
function acquireWriteLock() {
  let release;
  const acquired = new Promise((resolve) => {
    release = resolve;
  });
  const previous = tail;
  tail = previous.then(() => acquired);
  return previous.then(() => {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      release();
    };
  });
}

async function runExclusive(task) {
  const release = await acquireWriteLock();
  try {
    return await task();
  } finally {
    release();
  }
}

function holdLockUntilResponse(response, release) {
  response.once('finish', release);
  response.once('close', release);
}

export { acquireWriteLock, holdLockUntilResponse, runExclusive };
