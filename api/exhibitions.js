import { createHash, randomUUID } from 'node:crypto';
import { allowedWrite } from '../lib/write-origin.js';
import { presentationEnabled } from '../lib/showcase.js';
import { weeklyCourtRate } from '../src/brochure-content.js';
import { promotionStorage } from '../lib/promotion-storage.js';
import { auditEntry, auditKey, namedAccounts, studioActor } from '../lib/studio-access.js';
import { today } from '../src/campaigns.js';
import { courtFor, publicExhibition, readExhibitionEnquiry, updateExhibition, validExhibitionId } from '../src/exhibition-records.js';

const createEnquiry = `
  local existing = redis.call('HGET', KEYS[1], ARGV[1])
  if existing then
    if cjson.decode(existing).fingerprint == ARGV[2] then return 1 end
    return -1
  end
  if redis.call('INCR', KEYS[3]) == 1 then redis.call('EXPIRE', KEYS[3], 3600) end
  if tonumber(redis.call('GET', KEYS[3])) > 12 then return 0 end
  redis.call('HSET', KEYS[1], ARGV[1], ARGV[3])
  redis.call('ZADD', KEYS[2], ARGV[4], ARGV[1])
  return 1
`;

const saveEnquiry = `
  local previous = redis.call('HGET', KEYS[1], ARGV[1])
  if previous ~= ARGV[2] then return 0 end
  if ARGV[7] ~= '' then
    local candidates = redis.call('ZRANGEBYSCORE', KEYS[4], ARGV[8], '+inf')
    for _, id in ipairs(candidates) do
      if id ~= ARGV[1] then
        local raw = redis.call('HGET', KEYS[1], id)
        if raw and string.gsub(cjson.decode(raw).start, '-', '') <= ARGV[9] then return 2 end
      end
    end
    redis.call('ZADD', KEYS[4], ARGV[9], ARGV[1])
  else
    redis.call('ZREM', KEYS[4], ARGV[1])
  end
  if KEYS[4] ~= KEYS[5] then redis.call('ZREM', KEYS[5], ARGV[1]) end
  redis.call('HSET', KEYS[1], ARGV[1], ARGV[3])
  if ARGV[4] == '' then
    redis.call('ZREM', KEYS[2], ARGV[1])
    redis.call('HDEL', KEYS[6], ARGV[1])
  else
    redis.call('ZADD', KEYS[2], ARGV[6], ARGV[1])
    redis.call('HSET', KEYS[6], ARGV[1], ARGV[4])
  end
  redis.call('LPUSH', KEYS[3], ARGV[5])
  redis.call('LTRIM', KEYS[3], 0, 1999)
  return 1
`;

const digest = value => createHash('sha256').update(value).digest('hex');
const score = date => date.replaceAll('-', '');
const parse = raw => raw.filter(Boolean).map(JSON.parse);
const visibleToStaff = ({ fingerprint, ...record }) => record;

// In the showcase the only accepted request is a fixed fictional enquiry.
// No real contact data is collected, and reopening a court preserves review work.
function exampleEnquiry(court) {
  if (!courtFor(court)) return null;
  const start=Date.parse(today()+'T12:00:00Z')+7*86400000;
  return {
    id:'a9711b33-f619-4271-86a4-8a0a871cfa0'+court, court, alternate:'',
    start:today(new Date(start)),end:today(new Date(start+6*86400000)),length:7,
    organisation:'Alberton Makers · Demo',contact:'Sample exhibitor',email:'',phone:'',
    description:'A week of pop-up displays by local makers. This is a fictional enquiry.',
    quote:weeklyCourtRate,title:'Meet the makers',summary:'Discover local ceramics, textiles and homeware at Newmarket. Demo event only.',
  };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const storage = promotionStorage();
  const showcase=presentationEnabled(storage);
  const mode=showcase?'showcase':'live';
  if (storage.mode === 'preview' || (!showcase && process.env.VERCEL_ENV === 'preview' && process.env.EXHIBITIONS_LIVE !== '1')) {
    return res.json({ mode: 'preview', events: [] });
  }
  if (storage.mode !== 'live' || !namedAccounts() || (!showcase && process.env.EXHIBITIONS_LIVE !== '1')) return res.status(503).json({ error: 'Online exhibition enquiries are unavailable. Call mall reception.' });
  const { redis, key, adminKey } = storage;
  const records = key + ':exhibitions';
  const queue = records + ':queue';
  const calendar = records + ':calendar';
  const events = records + ':events';
  const listings = records + ':public';
  try {
    if (req.method === 'GET' && !req.query.staff) {
      const ids = await redis('ZRANGEBYSCORE', events, score(today()), '+inf', 'LIMIT', 0, 50);
      const values = ids.length ? await redis('HMGET', listings, ...ids) : [];
      return res.json({ mode, events: parse(values).map(event=>showcase?{...event,example:true}:event) });
    }
    if (req.method === 'POST' && !allowedWrite(req)) {
      return res.status(403).json({ error: 'Use the Newmarket app to submit this request.' });
    }
    if (req.method === 'POST' && (!req.body || Array.isArray(req.body) || typeof req.body !== 'object')) {
      return res.status(400).json({ error: 'Invalid exhibition request.' });
    }
    const body = req.body;
    if (req.method === 'POST' && showcase && body.action === 'enquire')
      return res.status(403).json({error:'This preview accepts sample enquiries only.'});
    if (req.method === 'POST' && (body.action === 'enquire' || (showcase && body.action==='example'))) {
      if (showcase && (await studioActor(req,storage))?.role!=='marketing')
        return res.status(403).json({error:'Marketing access required.'});
      const enquiry = showcase ? exampleEnquiry(body.court) : readExhibitionEnquiry(body);
      if (!enquiry) return res.status(400).json({ error: 'Check the court, dates, contact details and exhibition rules.' });
      if (body.website) return res.status(400).json({ error: 'Invalid exhibition request.' });
      const fingerprint = digest(showcase ? enquiry.id : JSON.stringify(enquiry));
      const revision = randomUUID();
      const createdAt = new Date().toISOString();
      const record = { ...enquiry, fingerprint, revision, createdAt, status: 'received', approvedCourt: enquiry.court };
      const client = String(req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'shared').split(',')[0].trim();
      const limiter = records + ':limit:' + digest(adminKey + ':' + client);
      const created = await redis('EVAL', createEnquiry, 3, records, queue, limiter,
        record.id, fingerprint, JSON.stringify(record), Date.parse(createdAt));
      if (created === 1) return res.status(201).json({ reference: record.id });
      if (created === -1) return res.status(409).json({ error: 'This reference already belongs to a received enquiry. Refresh before sending another.' });
      return res.status(429).json({ error: 'Too many enquiries from this connection. Try again later or call reception.' });
    }
    if (!['GET', 'POST'].includes(req.method)) return res.status(405).end();
    const actor = await studioActor(req, storage);
    if (actor?.role !== 'marketing') return res.status(403).json({ error: 'Marketing access required.' });
    if (req.method === 'GET') {
      const rawPage = Number(req.query.page || 1);
      const page = Number.isSafeInteger(rawPage) && rawPage > 0 && rawPage <= 1000 ? rawPage : 1;
      const offset = (page - 1) * 25;
      const ids = await redis('ZREVRANGE', queue, offset, offset + 25);
      const values = ids.length ? await redis('HMGET', records, ...ids.slice(0, 25)) : [];
      return res.json({ mode, records: parse(values).map(visibleToStaff), next: ids.length > 25 });
    }
    if (body.action !== 'review' || !validExhibitionId(body.id)) return res.status(400).json({ error: 'Invalid review request.' });
    const previous = await redis('HGET', records, body.id);
    if (!previous) return res.status(404).json({ error: 'This enquiry could not be found.' });
    const current = JSON.parse(previous);
    if (body.revision !== current.revision) return res.status(409).json({ error: 'This enquiry changed. Refresh before trying again.' });
    const record = updateExhibition(current, body);
    if (!record) return res.status(400).json({ error: 'Check the quote and contract. Public events also require recorded payment, a title and a description.' });
    record.revision = randomUUID();
    const published = record.published ? JSON.stringify(publicExhibition(record)) : '';
    const saved = await redis('EVAL', saveEnquiry, 6, records, events, auditKey(key),
      calendar + ':' + record.approvedCourt, calendar + ':' + current.approvedCourt, listings,
      record.id, previous, JSON.stringify(record), published, auditEntry(actor, 'exhibition.review', record.id),
      score(record.end), record.status === 'confirmed' ? 'confirmed' : '', score(record.start), score(record.end));
    if (saved === 2) return res.status(409).json({ error: 'This court already has a confirmed exhibition for some of those dates.' });
    if (saved !== 1) return res.status(409).json({ error: 'This enquiry changed. Refresh before trying again.' });
    return res.json({ record: visibleToStaff(record) });
  } catch {
    return res.status(503).json({ error: 'The exhibition service is temporarily unavailable. Try again or call reception.' });
  }
}
