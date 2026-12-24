import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { presenter } from './showcase.js';

const sessionSeconds = 8 * 60 * 60;
const digest = value => createHash('sha256').update(value).digest('hex');
const credential = value => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
export const accountId = value => typeof value === 'string' && /^[a-z0-9][a-z0-9._@+-]{2,79}$/.test(value);
export const accountKey = key => key + ':accounts';
export const auditKey = key => key + ':audit';
// Host-only cookie. Moving to the prefixed name requires one fresh staff sign-in.
const cookieName = '__Host-newmarket_studio';
const cookieToken = req => req.headers.cookie?.split(/;\s*/).find(value => value.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
const sessionKey = (key, token) => key + ':session:' + digest(token);
const attemptKey = (key,id,presentation=false) => key + ':login-limit:' +
  (presentation ? 'presenter' : digest(accountId(id) ? id : 'invalid'));
const pairKey = (key,id) => key + ':pair:' + digest(id);

// A missing feature flag must never switch production to shared keys.
export const namedAccounts = () => process.env.VERCEL_ENV === 'production' ||
  process.env.PROMOTION_NAMED_ACCOUNTS === '1';
export const publicAccount = ({ id, name, role, store, active, presenter:demo }) =>
  ({ id, name, role, store, active, ...(demo ? {presenter:true} : {}) });
export const accountSecret = () => randomBytes(32).toString('base64url');
export const hashAccountSecret = digest;
export const auditEntry = (actor, action, target) => JSON.stringify({
  actor: actor?.id || 'legacy', name: actor?.name || 'Legacy access', action, target, at: new Date().toISOString(),
});

export async function studioActor(req, storage) {
  const {redis,key}=storage;
  const token = cookieToken(req);
  if (!credential(token)) return null;
  const session = await redis('GET', sessionKey(key, token));
  if (!session) return null;
  const { id, version, expiresAt } = JSON.parse(session);
  if (!accountId(id) || !Number.isSafeInteger(expiresAt) || expiresAt <= Date.now() ||
      typeof version !== 'string' || !/^[a-f0-9]{64}$/.test(version)) return null;
  const raw = await redis('HGET', accountKey(key), id);
  const account = raw && JSON.parse(raw);
  if (account?.id !== id || !['marketing', 'retailer'].includes(account.role)) return null;
  if (account.presenter && presenter(storage,account.role)?.codeHash !== version) return null;
  return account.active === true && account.codeHash === version ? { ...publicAccount(account), raw, expiresAt } : null;
}

const loginWindow = `
  local count = redis.call('INCR', KEYS[1])
  if count == 1 then redis.call('EXPIRE', KEYS[1], 900) end
  return count
`;
export async function loginAllowed({ redis, key }, id, presentation=false) {
  const count = await redis('EVAL', loginWindow, 1, attemptKey(key,id,presentation));
  return Number.isSafeInteger(count) && count > 0 && count <= 5;
}

// A pairing code is issued in person, expires after ten minutes, is tied to
// this account version, and is consumed atomically with a successful login.
const pairDigest = (storage,account,code) => createHmac('sha256',storage.adminKey)
  .update([account.id,account.codeHash,code].join('|')).digest('hex');
export async function issuePair(storage,actor,account,original) {
  const code = String(randomInt(100000000)).padStart(8,'0');
  const {redis,key} = storage;
  const issued = await redis('EVAL',`
    if redis.call('HGET',KEYS[3],ARGV[3]) ~= ARGV[4] then return 0 end
    if redis.call('HGET',KEYS[3],ARGV[5]) ~= ARGV[6] then return 0 end
    redis.call('SET',KEYS[1],ARGV[1],'EX',600)
    redis.call('DEL',KEYS[4])
    redis.call('LPUSH',KEYS[2],ARGV[2])
    redis.call('LTRIM',KEYS[2],0,1999)
    return 1
  `,4,pairKey(key,account.id),auditKey(key),accountKey(key),attemptKey(key,account.id),
  pairDigest(storage,account,code),auditEntry(actor,'staff.pair',account.id),account.id,original,actor.id,actor.raw);
  if (!issued) return null;
  return {code,expiresAt:Date.now()+600000};
}

const start = `
  if redis.call('HGET',KEYS[1],ARGV[1]) ~= ARGV[2] then return 0 end
  if ARGV[3] ~= '' then
    if redis.call('GET',KEYS[2]) ~= ARGV[3] then return 0 end
    redis.call('DEL',KEYS[2])
  end
  if ARGV[7] == 'switch' and redis.call('EXISTS',KEYS[6]) == 0 then return 0 end
  redis.call('DEL',KEYS[6])
  redis.call('SET',KEYS[3],ARGV[4],'EX',ARGV[5])
  if ARGV[7] == 'login' then redis.call('DEL',KEYS[4]) end
  redis.call('LPUSH',KEYS[5],ARGV[6])
  redis.call('LTRIM',KEYS[5],0,1999)
  return 1
`;
export async function openSession(req,res,storage,id,code,options={}) {
  const {redis,key}=storage;
  if (!accountId(id)) return null;
  const raw = await redis('HGET',accountKey(key),id);
  const account = raw && JSON.parse(raw);
  let pairing='';
  if (account?.active !== true || account.id !== id || !['marketing', 'retailer'].includes(account.role) ||
      typeof account.codeHash !== 'string' || !/^[a-f0-9]{64}$/.test(account.codeHash)) return null;
  if (options.presenter) {
    if (!account.presenter || presenter(storage,account.role)?.codeHash !== account.codeHash) return null;
  } else if (account.presenter) return null;
  else if (typeof code==='string' && /^\d{8}$/.test(code)) pairing = pairDigest(storage,account,code);
  else if (!credential(code) || !timingSafeEqual(Buffer.from(digest(code)),Buffer.from(account.codeHash))) return null;
  const seconds = options.presenter ? 2*60*60 : sessionSeconds;
  const expiresAt = options.until || Date.now()+seconds*1000;
  const ttl = Math.ceil((expiresAt-Date.now())/1000);
  if (ttl <= 0) return null;
  const token = accountSecret();
  const prior = cookieToken(req);
  const action = options.until ? 'switch' : 'login';
  const ok = await redis('EVAL',start,6,accountKey(key),pairKey(key,id),sessionKey(key,token),
    attemptKey(key,id,options.presenter),auditKey(key),
    sessionKey(key,credential(prior)?prior:token),id,raw,pairing,
    JSON.stringify({id,version:account.codeHash,expiresAt}),ttl,auditEntry(account,'staff.'+action,id),action);
  if (!ok) return null;
  setCookie(res,token,ttl);
  return {account:publicAccount(account),expiresAt};
}

export async function closeSession(req, res, { redis, key }) {
  const token = cookieToken(req);
  if (credential(token)) await redis('DEL', sessionKey(key, token));
  setCookie(res, '', 0);
}

function setCookie(res, token, seconds) {
  res.setHeader('Set-Cookie', `${cookieName}=${token}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Strict`);
}
