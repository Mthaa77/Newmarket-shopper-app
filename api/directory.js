import { withPublishedSchedules } from '../lib/branch-schedules.js';
import { presentationEnabled } from '../lib/showcase.js';
import { promotionStorage } from '../lib/promotion-storage.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).end();
  const storage = promotionStorage();
  const { mode, redis, key } = storage;
  if (mode === 'preview') return res.json({ records: {}, source: 'fixture' });
  if (mode !== 'live') return res.status(503).json({ error: 'Directory service unavailable.' });
  try {
    const flat = await redis('HGETALL', key + ':directory');
    const records = Object.fromEntries(Array.from({ length: flat.length / 2 }, (_, index) =>
      [flat[index * 2], JSON.parse(flat[index * 2 + 1])]));
    // Cache public listings only at Vercel. Staff and browsers always revalidate.
    if (!process.env.PROMOTIONS_PREVIEW_NAMESPACE && !req.headers?.cookie && !req.headers?.authorization)
      res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=30');
    return res.json({ records:presentationEnabled(storage)?withPublishedSchedules(records):records, source: 'live' });
  } catch {
    return res.status(503).json({ error: 'Directory service unavailable.' });
  }
}
