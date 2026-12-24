export const campaignKey = 'newmarket:campaigns:v1';

export function promotionStorage() {
  const isPreview = process.env.VERCEL_ENV === 'preview';
  const namespace = process.env.PROMOTIONS_PREVIEW_NAMESPACE || '';
  if (process.env.VERCEL_ENV !== 'production' && process.env.PROMOTIONS_PREVIEW_FIXTURES === '1') return { mode: 'preview' };
  if (isPreview && !/^[a-z0-9-]{1,40}$/.test(namespace)) return { mode: 'unavailable' };

  const upstash = [process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN];
  const kv = [process.env.KV_REST_API_URL, process.env.KV_REST_API_TOKEN];
  const adminKey = process.env.PROMOTION_ADMIN_KEY;
  const [url, token] = upstash.every(Boolean) ? upstash : kv;

  if (![...upstash, ...kv, adminKey].some(Boolean)) {
    return { mode: 'unavailable' };
  }
  if (!url || !token || !adminKey || !['preview', 'production'].includes(process.env.VERCEL_ENV)) return { mode: 'unavailable' };
  try {
    const endpoint = new URL(url);
    if (endpoint.username || endpoint.password || endpoint.search || endpoint.hash || (endpoint.protocol !== 'https:' && !(isPreview && endpoint.protocol === 'http:' && ['localhost','127.0.0.1'].includes(endpoint.hostname)))) return { mode: 'unavailable' };
  } catch { return { mode: 'unavailable' }; }

  async function redis(...command) {
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'error',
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

// A hosting build must fail before replacing a functioning production release
// with an unconfigured shopper shell. This check never contacts storage.
export function validateRelease() {
  if (process.env.VERCEL_ENV !== 'production') return;
  if (process.env.NEWMARKET_PRESENTER_HASH || process.env.PROMOTIONS_PREVIEW_NAMESPACE ||
      process.env.PROMOTIONS_PREVIEW_FIXTURES === '1') {
    throw Error('Remove preview-only settings from the production environment.');
  }
  if (promotionStorage().mode !== 'live') {
    throw Error('Production needs a complete HTTPS Redis REST pair and PROMOTION_ADMIN_KEY.');
  }
}
