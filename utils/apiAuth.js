const crypto = require('crypto');
const net = require('net');
const { logEvent } = require('./logger');

const MIN_ADMIN_TOKEN_LENGTH = 32;

const hashKey = (key) => crypto.createHash('sha256').update(key).digest('hex');

function generateKey() {
  const key = `lhk_${crypto.randomBytes(32).toString('base64url')}`;
  return { key, prefix: key.slice(0, 12), hash: hashKey(key) };
}

const bearerToken = (req) => req.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1] || null;

/** Daftar IP/CIDR dipisah koma. null = tidak dibatasi. Entri salah menggagalkan startup. */
function parseIpAllowlist(value) {
  const entries = (value || '').split(',').map((item) => item.trim()).filter(Boolean);
  if (!entries.length) return null;

  const list = new net.BlockList();
  for (const entry of entries) {
    const [address, bits] = entry.split('/');
    const family = net.isIP(address);
    if (!family) throw new Error(`ADMIN_API_ALLOWED_IPS berisi alamat tidak valid: ${entry}`);
    if (bits === undefined) list.addAddress(address, `ipv${family}`);
    else list.addSubnet(address, Number(bits), `ipv${family}`);
  }
  return list;
}

function isAllowedIp(list, ip) {
  if (!list) return true;
  const address = String(ip || '').replace(/^::ffff:(?=\d+\.)/i, '');
  const family = net.isIP(address);
  return Boolean(family) && list.check(address, `ipv${family}`);
}

/** Autentikasi API admin (server-ke-server). Tanpa token yang cukup panjang, API admin mati. */
function adminAuth({ token, allowedIps } = {}) {
  const allowlist = parseIpAllowlist(allowedIps);
  const expected = token && token.length >= MIN_ADMIN_TOKEN_LENGTH ? Buffer.from(hashKey(token)) : null;

  return (req, res, next) => {
    if (!expected) return res.status(503).json({ error: 'API admin belum diaktifkan.' });

    const given = bearerToken(req);
    const valid = isAllowedIp(allowlist, req.ip)
      && given !== null
      && crypto.timingSafeEqual(Buffer.from(hashKey(given)), expected);

    if (!valid) {
      logEvent({ event: 'admin_api', action: 'unauthorized_access', status: 'error', extra: { ip: req.ip } });
      return res.status(401).json({ error: 'Tidak diizinkan.' });
    }
    return next();
  };
}

/** Autentikasi sistem integrasi lewat header "Authorization: Bearer <api key>". */
function apiKeyAuth(db) {
  return async (req, res, next) => {
    const given = bearerToken(req);
    const record = given ? await db.ApiKey.findOne({ where: { key_hash: hashKey(given) } }) : null;
    const expired = record?.expires_at && new Date(record.expires_at) <= new Date();

    if (!record || record.revoked_at || expired) {
      return res.status(401).json({ error: 'API key tidak valid.' });
    }

    await record.update({ last_used_at: new Date() });
    req.apiKey = record;
    return next();
  };
}

module.exports = { generateKey, hashKey, adminAuth, apiKeyAuth, parseIpAllowlist, isAllowedIp };
