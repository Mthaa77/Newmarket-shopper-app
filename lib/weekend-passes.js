import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { today } from '../src/campaigns.js';
import { holdMinutes, maxPasses, passCode } from '../src/pass-format.js';
import { activityKey, activityLifetime, findPlacement } from './campaign-attribution.js';
import { accountKey, auditEntry, auditKey } from './studio-access.js';
import { configurePass, redeemPass, reservePass } from './pass-scripts.js';

const isUuid = value => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
const hash = value => createHash('sha256').update(value).digest('hex');
const scopedHash = (value, secret) => createHmac('sha256', secret).update(value).digest('hex');
const keys = key => {
  const prefix = key + ':pass';
  return {
    code: value => prefix + ':code:' + value,
    holds: id => prefix + ':holds:' + id,
    holder: (id, holder) => prefix + ':holder:' + id + ':' + holder,
    rate: (id, address) => prefix + ':rate:' + id + ':' + address,
    used: prefix + ':used',
    staff: prefix + ':staff',
    totals: key + ':metrics',
  };
};

export function verifiedKey(value, expected) {
  return typeof value === 'string' && typeof expected === 'string' && Boolean(value && expected) &&
    timingSafeEqual(Buffer.from(hash(value), 'hex'), Buffer.from(hash(expected), 'hex'));
}

export function bearer(req) {
  const header = req.headers?.authorization;
  return typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : '';
}

export async function setPassLimit({ redis, key }, { campaign, limit }, now = Date.now(), actor) {
  if (!isUuid(campaign) || !Number.isInteger(limit) || limit < 0 || limit > maxPasses) return ['invalid'];
  const k = keys(key);
  const audit = actor ? [auditKey(key)] : [];
  const args = actor ? [auditEntry(actor, 'campaign.pass-limit', campaign)] : [];
  return [await redis('EVAL', configurePass, 3 + audit.length, key, k.holds(campaign), k.used, ...audit, campaign, now, limit, ...args)];
}

export async function issueStaffKey({ redis, key }, store) {
  const secret = randomBytes(24).toString('base64url');
  await redis('HSET', keys(key).staff, store, hash(secret));
  return secret;
}

export async function staffAuthorized({ redis, key }, store, secret) {
  if (!/^[A-Za-z0-9_-]{32}$/.test(secret)) return false;
  const expected = await redis('HGET', keys(key).staff, store);
  return verifiedKey(hash(secret), expected);
}

export async function claimPass(storage, { campaign, visitor, source }, address, now = Date.now()) {
  if (!isUuid(campaign) || !isUuid(visitor)) return ['invalid'];
  const { redis, key, adminKey } = storage;
  const raw = await redis('HGET', key, campaign);
  if (!raw) return ['inactive'];
  const offer = JSON.parse(raw);
  const day = today(new Date(now));
  const closing = Date.parse(offer.end + 'T22:00:00Z'); // Johannesburg midnight after the final date.
  if (!Number.isFinite(closing)) return ['inactive'];
  const placement = await findPlacement(storage, source, campaign);
  const k = keys(key);
  const holder = hash(visitor);
  const holderKey = k.holder(campaign, holder);
  const throttleKey = k.rate(campaign, address ? scopedHash(address, adminKey) : 'off');
  for (let attempt = 0; attempt < 4; attempt++) {
    const pointer = await redis('GET', holderKey) || '';
    const code = randomBytes(6).toString('hex').toUpperCase();
    const result = await redis('EVAL', reservePass, 9, key, k.holds(campaign), k.used,
      holderKey, k.code(pointer), k.code(code), k.totals, activityKey(key, day), throttleKey,
      campaign, day, now, code, placement?.id || 'direct', pointer,
      holdMinutes * 60000, closing, activityLifetime, holder, address ? '1' : '0');
    if (result[0] !== 'retry') return result;
  }
  return ['busy'];
}

export async function passStatus({ redis, key }, { code, visitor }, now = Date.now()) {
  if (!passCode(code) || !isUuid(visitor)) return ['invalid'];
  const raw = await redis('GET', keys(key).code(code));
  if (!raw) return ['missing'];
  const pass = JSON.parse(raw);
  if (pass.holder !== hash(visitor)) return ['missing'];
  if (!pass.redeemedAt && pass.expiresAt <= now) return ['expired'];
  return ['ok', raw];
}

export async function confirmPass(storage, { store, code, request }, secret, now = Date.now(), actor) {
  if (!passCode(code) || !isUuid(request)) return ['invalid'];
  if (actor ? actor.role !== 'retailer' || actor.store !== store : !(await staffAuthorized(storage, store, secret))) return ['unauthorized'];
  const { redis, key } = storage;
  const k = keys(key);
  const raw = await redis('GET', k.code(code));
  if (!raw) return ['missing'];
  const { campaign } = JSON.parse(raw);
  const day = today(new Date(now));
  const args = actor ? [actor.id] : [];
  return redis('EVAL', redeemPass, 7, actor ? accountKey(key) : k.staff, k.code(code), key, k.holds(campaign), k.used,
    k.totals, activityKey(key, day), store, actor ? actor.raw : hash(secret), code, campaign, now, day, activityLifetime, request, ...args);
}

export function publicPass(raw) {
  const { code, campaign, store, expiresAt, redeemedAt } = JSON.parse(raw);
  return { code, campaign, store, expiresAt, ...(redeemedAt ? { redeemedAt } : {}) };
}
