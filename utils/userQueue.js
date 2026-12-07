const queues = new Map();

/** Menjalankan task milik satu pengguna secara berurutan agar draf tidak saling menimpa. */
function runForUser(userId, task) {
  const previous = queues.get(userId) || Promise.resolve();
  const current = previous.catch(() => {}).then(task);
  queues.set(userId, current);

  const cleanup = () => {
    if (queues.get(userId) === current) queues.delete(userId);
  };
  current.then(cleanup, cleanup);

  return current;
}

module.exports = { runForUser };
