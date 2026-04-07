function logEvent({
  event,
  userId = null,
  action = null,
  status = 'info',
  durationMs = null,
  error = null,
  extra = null,
}) {
  const payload = {
    ts: new Date().toISOString(),
    event,
    user_id: userId,
    action,
    status,
    duration_ms: durationMs,
  };

  if (error) payload.error = error;
  if (extra) payload.extra = extra;

  console.log(JSON.stringify(payload));
}

module.exports = { logEvent };

