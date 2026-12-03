export const campaignKey = 'newmarket:campaigns:v1';

export function promotionStorage() {
  const isPreview = process.env.VERCEL_ENV === 'preview';
  const namespace = process.env.PROMOTIONS_PREVIEW_NAMESPACE || '';
  if (isPreview && (process.env.PROMOTIONS_PREVIEW_FIXTURES === '1' || !/^[a-z0-9-]{1,40}$/.test(namespace))) {
    return { mode: 'preview' };
  }

  const upstash = [process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN];
  const kv = [process.env.KV_REST_API_URL, process.env.KV_REST_API_TOKEN];
  const adminKey = process.env.PROMOTION_ADMIN_KEY;
  const [url, token] = upstash.every(Boolean) ? upstash : kv;

  if (![...upstash, ...kv, adminKey].some(Boolean)) {
    return { mode: process.env.VERCEL_ENV === 'production' ? 'unavailable' : 'preview' };
  }
  if (!url || !token || !adminKey) return { mode: 'unavailable' };

  async function redis(...command) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error('Campaign storage unavailable');
    const data = await response.json();
    if (data.error || !Object.hasOwn(data, 'result')) throw new Error('Campaign storage unavailable');
    return data.result;
  }

  const key = isPreview ? `${campaignKey}:preview:${namespace}` : campaignKey;
  return { mode: 'live', adminKey, redis, key, isPreview };
}
