const { logEvent } = require('./logger');

/**
 * Mencatat perubahan oleh admin. Nama pelaku dikirim website lewat header X-Admin-User;
 * nilainya dipercaya karena hanya pemegang token admin yang bisa memanggil.
 */
async function recordAdminAction(db, req, action, target, detail) {
  const actor = req.get('x-admin-user')?.trim().slice(0, 100) || 'tidak disebutkan';
  await db.AdminLog.create({
    actor,
    action,
    target: String(target),
    detail: detail ? JSON.stringify(detail) : null,
  });
  logEvent({ event: 'admin_api', action, status: 'success', extra: { target: String(target) } });
}

module.exports = { recordAdminAction };
