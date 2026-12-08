import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const sessionSeconds = 8 * 60 * 60;
const digest = value => createHash('sha256').update(value).digest('hex');
const credential = value => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
export const accountId = value => typeof value === 'string' && /^[a-z0-9][a-z0-9._@+-]{2,79}$/.test(value);
export const accountKey = key => key + ':accounts';
export const auditKey = key => key + ':audit';
const cookieName = 'newmarket_studio';
const cookieToken = req => req.headers.cookie?.split(/;\s*/).find(value => value.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
const sessionKey = (key, token) => key + ':session:' + digest(token);

export const namedAccounts = () => process.env.PROMOTION_NAMED_ACCOUNTS === '1';
export const publicAccount = ({ id, name, role, store, active }) => ({ id, name, role, store, active });
export const accountSecret = () => randomBytes(32).toString('base64url');
export const hashAccountSecret = digest;
export const auditEntry = (actor, action, target) => JSON.stringify({
  actor: actor?.id || 'legacy', name: actor?.name || 'Legacy access', action, target, at: new Date().toISOString(),
});

export async function studioActor(req, { redis, key }) {
  const token = cookieToken(req);
  if (!credential(token)) return null;
  const session = await redis('GET', sessionKey(key, token));
  if (!session) return null;
  const { id, version } = JSON.parse(session);
  if (!accountId(id)) return null;
  const raw = await redis('HGET', accountKey(key), id);
  const account = raw && JSON.parse(raw);
  return account?.active && account.codeHash === version ? { ...publicAccount(account), raw } : null;
}

const loginWindow = `
  local count = redis.call('INCR', KEYS[1])
  if count == 1 then redis.call('EXPIRE', KEYS[1], 900) end
  return count
`;
export async function loginAllowed({ redis, key }, id) {
  // A fixed window is shared across instances, and keys never contain account IDs.
  const identity = accountId(id) ? id : 'invalid';
  const count = await redis('EVAL', loginWindow, 1, key + ':login-limit:' + digest(identity));
  return Number.isSafeInteger(count) && count > 0 && count <= 5;
}

export async function openSession(req, res, { redis, key }, id, code) {
  if (!accountId(id) || !credential(code)) return null;
  const raw = await redis('HGET', accountKey(key), id);
  const account = raw && JSON.parse(raw);
  if (!account?.active || !timingSafeEqual(Buffer.from(digest(code), 'hex'), Buffer.from(account.codeHash, 'hex'))) return null;
  await closeSession(req, res, { redis, key });
  const token = accountSecret();
  await redis('SET', sessionKey(key, token), JSON.stringify({ id, version: account.codeHash }), 'EX', sessionSeconds);
  setCookie(res, token, sessionSeconds);
  return publicAccount(account);
}

export async function closeSession(req, res, { redis, key }) {
  const token = cookieToken(req);
  if (credential(token)) await redis('DEL', sessionKey(key, token));
  setCookie(res, '', 0);
}

function setCookie(res, token, seconds) {
  res.setHeader('Set-Cookie', `${cookieName}=${token}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Strict`);
}
