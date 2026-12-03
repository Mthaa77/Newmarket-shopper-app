import { promotionStorage } from './promotion-storage.js';
import { accountId, accountKey, auditEntry, auditKey, namedAccounts } from './studio-access.js';

const issueAccount = `
  if redis.call('HEXISTS', KEYS[1], ARGV[1]) == 1 then return 0 end
  redis.call('HSET', KEYS[1], ARGV[1], ARGV[2])
  redis.call('LPUSH', KEYS[2], ARGV[3])
  redis.call('LTRIM', KEYS[2], 0, 1999)
  return 1
`;

export async function provisionInitialStaff() {
  if (process.env.VERCEL_ENV !== 'production' || !process.env.PROMOTION_INITIAL_STAFF) return;
  const { id, name, codeHash } = JSON.parse(process.env.PROMOTION_INITIAL_STAFF);
  if (!namedAccounts() || !accountId(id) || typeof name !== 'string' || !name.trim() ||
      name.length > 80 || typeof codeHash !== 'string' || !/^[a-f0-9]{64}$/.test(codeHash)) {
    throw Error('Invalid initial Promotion Studio account configuration.');
  }
  const { mode, redis, key } = promotionStorage();
  if (mode !== 'live') throw Error('Production Promotion Studio storage is unavailable.');
  const record = { id, name, codeHash, role:'marketing', store:'', active:true };
  const actor = { id:'bootstrap', name:'Release setup' };
  const created = await redis('EVAL', issueAccount, 2, accountKey(key), auditKey(key),
    id, JSON.stringify(record), auditEntry(actor, 'staff.bootstrap', id));
  console.log(Number(created) === 1 ? 'Initial production Studio account provisioned.' : 'Initial production Studio account already exists.');
}
