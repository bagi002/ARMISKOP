import { AsyncLocalStorage } from 'node:async_hooks';

let tail = Promise.resolve();
const lockScope = new AsyncLocalStorage();

// Serijalizuje izmene: svi upiti dele jednu SQLite konekciju, pa se transakcije dva igraca ne smeju preplitati.
// Reentrantno samo u istom async scope-u vlasnika katanca (multiplayerGate drzi scope do finish/close odgovora).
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
  if (lockScope.getStore()) return task();
  const release = await acquireWriteLock();
  try {
    return await lockScope.run(true, task);
  } finally {
    release();
  }
}

function holdLockUntilResponse(response, release) {
  response.once('finish', release);
  response.once('close', release);
}

// Gate: uzmi katanac i drzi ALS do kraja HTTP odgovora, pa ugnjezdeni runExclusive ne deadlockuje.
async function runWithRequestWriteLock(response, work) {
  if (lockScope.getStore()) return work();
  const release = await acquireWriteLock();
  holdLockUntilResponse(response, release);
  return lockScope.run(true, async () => {
    const done = new Promise((resolve) => {
      response.once('finish', resolve);
      response.once('close', resolve);
    });
    try {
      await work();
    } catch (error) {
      release();
      throw error;
    }
    await done;
  });
}

export { acquireWriteLock, holdLockUntilResponse, runExclusive, runWithRequestWriteLock };
