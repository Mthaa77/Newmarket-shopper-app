import { presentationEnabled, presenter, presenterCodeValid, preparePresentation, reservedId } from '../lib/showcase.js';
import { campaignImagePath, campaignJpeg } from '../lib/campaign-image.js';
import { readReport, currentResults } from '../lib/campaign-attribution.js';
import { reportRows, metrics } from '../src/campaign-report.js';
import { findPlace } from '../src/data.js';
import { readDirectoryUpdate } from '../src/directory-content.js';
import { promotionStorage } from '../lib/promotion-storage.js';
import {
  accountId, accountKey, accountSecret, auditEntry, auditKey, closeSession, hashAccountSecret,
  namedAccounts, openSession, publicAccount, studioActor, loginAllowed, issuePair,
} from '../lib/studio-access.js';
import { bearer, verifiedKey } from '../lib/weekend-passes.js';
import { acceptRequest } from '../lib/write-origin.js';

// Do not inflate the full dashboard response with every uploaded cover.
// Unpublished artwork is available only after a second role and store check.
function workspaceCampaign({photo,requestFingerprint,...row}) {
  return campaignJpeg(photo) ? {...row,imageUrl:campaignImagePath(row.id)+'&staff=1'} : row;
}

const bootstrapOnce = `
  if redis.call('EXISTS', KEYS[3]) == 1 or redis.call('HLEN', KEYS[1]) ~= 0 then return 0 end
  redis.call('HSET', KEYS[1], ARGV[1], ARGV[2])
  redis.call('SET', KEYS[3], '1')
  redis.call('LPUSH', KEYS[2], ARGV[3])
  redis.call('LTRIM', KEYS[2], 0, 1999)
  return 1
`;

const saveWithAudit = `
  -- Staff changes require the issuing manager to still hold the same account
  -- at commit time. Two managers cannot concurrently disable one another.
  if ARGV[6] and redis.call('HGET', KEYS[1], ARGV[5]) ~= ARGV[6] then return 0 end
  local previous = redis.call('HGET', KEYS[1], ARGV[1]) or ''
  if previous ~= ARGV[2] then return 0 end
  if KEYS[3] then
    local pending=redis.call('HGET',KEYS[3],ARGV[1])
    if not pending or cjson.decode(pending).revision~=ARGV[5] then return -1 end
    redis.call('HDEL',KEYS[3],ARGV[1])
  end
  redis.call('HSET', KEYS[1], ARGV[1], ARGV[3])
  redis.call('LPUSH', KEYS[2], ARGV[4])
  redis.call('LTRIM', KEYS[2], 0, 1999)
  return 1
`;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!acceptRequest(req, res)) return;
  const storage = promotionStorage();
  if (storage.mode !== 'live' || !namedAccounts()) return res.status(404).json({ error: 'Named staff access is unavailable.' });
  const { redis, key } = storage;
  const accounts = accountKey(key);
  const reviewKey = key + ':listing-reviews';
  try {
    if (req.method === 'GET') {
      const actor = await studioActor(req, storage);
      if (req.query.results) {
        if (actor?.role!=='marketing') return res.status(403).json({error:'Marketing access required.'});
        return res.json(await currentResults(storage));
      }
      const session = {account:actor ? publicAccount(actor) : null,
        expiresAt:actor?.expiresAt || null, presentation:presentationEnabled(storage)};
      if (req.query.session || (req.query.workspace && !actor)) return res.json(session);
      if (req.query.retailer || (req.query.workspace && actor?.role === 'retailer')) {
        if (actor?.role !== 'retailer') return res.status(403).json({error:'Retailer access required.'});
        // Filter the queue and aggregate counters on the server. No other tenant's records leave this scope.
        const [campaigns, week, pending] = await Promise.all([
          redis('HVALS',key), readReport(storage), redis('HGET',reviewKey,actor.store)
        ]);
        const own = campaigns.map(JSON.parse).filter(c=>c.store===actor.store && !c.preview);
        const totals = Object.fromEntries(Object.keys(metrics).map(metric=>[metric,0]));
        for (const {counts} of reportRows(own,week.placements,week.activity)) {
          for (const metric of Object.keys(totals)) totals[metric] += counts[metric];
        }
        const weekly = {store:actor.store, starts:week.starts, ends:week.ends, totals,
          pending:Boolean(pending), offers:own.map(workspaceCampaign)};
        return res.json(req.query.workspace ? {...session,weekly} : weekly);
      }
      if (actor?.role !== 'marketing') return res.status(403).json({ error: 'Marketing access required.' });
      const [rawAccounts, rawAudit, reviews, campaigns, week] = await Promise.all([
        redis('HVALS', accounts), redis('LRANGE', auditKey(key), 0, 49), redis('HVALS',reviewKey),
        ...(req.query.workspace ? [redis('HVALS',key),readReport(storage)] : []),
      ]);
      const admin = {reviews:reviews.map(JSON.parse), accounts:rawAccounts.map(raw=>publicAccount(JSON.parse(raw))), audit:rawAudit.map(JSON.parse)};
      return res.json(req.query.workspace ? {...session, ...admin, campaigns:campaigns.map(raw=>workspaceCampaign(JSON.parse(raw))), week} : admin);
    }
    const body = req.body;
    if (body.action === 'login') {
      if (!await loginAllowed(storage, body.id)) return res.status(429).json({ error: 'Too many sign-in attempts. Try again later.' });
      const session = await openSession(req, res, storage, body.id, body.code);
      return session ? res.json(session) : res.status(401).json({ error: 'Check your account ID and personal access code.' });
    }
    if (body.action === 'present' || body.action === 'switch') {
      const target = presenter(storage,body.role);
      if (!target) return res.status(403).json({error:'Presentation access is unavailable.'});
      let until;
      if (body.action === 'present') {
        if (!await loginAllowed(storage,null,true)) return res.status(429).json({error:'Too many sign-in attempts. Try again in 15 minutes.'});
        if (!presenterCodeValid(storage,body.code)) return res.status(401).json({error:'Check the private presenter code and try again.'});
        await preparePresentation(storage);
      } else {
        const current = await studioActor(req,storage);
        if (!current?.presenter || !current.expiresAt) return res.status(403).json({error:'Sign in as a presenter first.'});
        until = current.expiresAt;
      }
      const session = await openSession(req,res,storage,target.id,null,{presenter:true,until});
      return session ? res.json(session) : res.status(401).json({error:'Sign in to start a new presentation.'});
    }
    if (body.action === 'logout') {
      await closeSession(req, res, storage);
      return res.json({ ok: true });
    }
    const actor = await studioActor(req, storage);
    if (body.action === 'propose') {
      if (actor?.role !== 'retailer' || body.id !== actor.store || !findPlace(actor.store))
        return res.status(403).json({error:'Use your own store listing.'});
      const note = typeof body.note === 'string' ? body.note.trim() : '';
      if (!note || note.length > 500) return res.status(400).json({error:'Enter up to 500 characters.'});
      const proposal = {id:actor.store,note,at:new Date().toISOString(),revision:accountSecret()};
      const ok = await redis('EVAL',saveWithAudit,2,reviewKey,auditKey(key),actor.store,'',
        JSON.stringify(proposal),auditEntry(actor,'listing.propose',actor.store));
      return ok ? res.json({pending:true}) : res.status(409).json({error:'A change is already awaiting review.'});
    }
    const bootstrap = body.action === 'bootstrap' && verifiedKey(bearer(req), process.env.PROMOTION_BOOTSTRAP_KEY);
    if (body.action === 'bootstrap' ? !bootstrap : actor?.role !== 'marketing') return res.status(403).json({ error: 'Marketing access required.' });
    if (body.action === 'reviewed') {
      if (!findPlace(body.id)) return res.status(400).json({error:'Choose a listing.'});
      const pending = await redis('HGET',reviewKey,body.id);
      if (!pending || JSON.parse(pending).revision !== body.revision)
        return res.status(409).json({error:'Refresh the listing queue.'});
      const ok = await redis('EVAL',`
        if redis.call('HGET', KEYS[1], ARGV[1]) ~= ARGV[2] then return 0 end
        redis.call('HDEL', KEYS[1], ARGV[1])
        redis.call('LPUSH', KEYS[2], ARGV[3])
        redis.call('LTRIM', KEYS[2], 0, 1999)
        return 1`,2,reviewKey,auditKey(key),body.id,pending,auditEntry(actor,'listing.reviewed',body.id));
      return ok ? res.json({pending:false}) : res.status(409).json({error:'Refresh the listing queue.'});
    }
    if (body.action === 'directory') {
      const record = readDirectoryUpdate(body);
      if (!record) return res.status(400).json({ error: 'Check the listing, hours and date-specific exceptions. Use HH:MM–HH:MM or Closed.' });
      const directory = key + ':directory';
      const previous = await redis('HGET', directory, body.id) || '';
      const revision = previous ? JSON.parse(previous).revision : '';
      if (body.revision !== revision) return res.status(409).json({ error: 'The listing changed. Refresh the page before editing again.' });
      if (previous && !Object.hasOwn(record, 'exceptionHours')) {
        const savedExceptions = JSON.parse(previous).exceptionHours;
        if (savedExceptions) record.exceptionHours = savedExceptions;
      }
      record.revision = accountSecret();
      record.checkedAt = new Date().toISOString();
      // Resolve only the specific proposal the reviewer saw. A newer request
      // arriving before publication must stay in the queue for its own review.
      const resolve=Object.hasOwn(body,'reviewRevision');
      if (resolve && (typeof body.reviewRevision!=='string' || !body.reviewRevision))
        return res.status(400).json({error:'Choose the request to resolve.'});
      const keys=resolve ? [directory,auditKey(key),reviewKey] : [directory,auditKey(key)];
      const saved = await redis('EVAL',saveWithAudit,keys.length,...keys,
        body.id,previous,JSON.stringify(record),auditEntry(actor,resolve?'listing.published':'directory.update',body.id),
        resolve?body.reviewRevision:'');
      if (saved===-1) return res.status(409).json({error:'The request changed. Refresh the listing queue before publishing.'});
      return saved===1 ? res.json({ record,reviewClosed:resolve }) : res.status(409).json({ error: 'The listing changed. Refresh the page before editing again.' });
    }
    if (presentationEnabled(storage) && reservedId(body.id)) return res.status(403).json({error:'The presentation accounts are managed separately.'});
    if (!['issue', 'pair', 'disable', 'bootstrap'].includes(body.action) || !accountId(body.id)) return res.status(400).json({ error: 'Enter a valid account ID.' });
    const previous = await redis('HGET', accounts, body.id) || '';
    let record = previous ? JSON.parse(previous) : null;
    if (body.action === 'pair') {
      if (!record?.active || record.presenter || body.id === actor?.id) return res.status(400).json({error:'Choose another active staff account.'});
      const result = await issuePair(storage,actor,record,previous);
      if (!result) return res.status(409).json({error:'Account changed. Refresh and retry.'});
      return res.json({account:publicAccount(record), ...result});
    }
    let code;
    if (body.action === 'disable') {
      if (!record || body.id === actor?.id) return res.status(400).json({ error: 'You can only disable another existing account.' });
      record = { ...record, active: false, codeHash: '' };
    } else {
      const role = bootstrap ? 'marketing' : body.role;
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name || name.length > 80 || !['marketing', 'retailer'].includes(role) ||
          (role === 'retailer' && !findPlace(body.store))) return res.status(400).json({ error: 'Check the name, role and retailer.' });
      if (body.id === actor?.id) return res.status(400).json({ error: 'Ask another marketing account holder to reissue your access.' });
      code = accountSecret();
      record = { id: body.id, name, role, store: role === 'retailer' ? body.store : '', active: true, codeHash: hashAccountSecret(code) };
    }
    const target = bootstrap ? actor || { id: 'bootstrap', name: 'Setup administrator' } : actor;
    const saved = bootstrap
      ? await redis('EVAL', bootstrapOnce, 3, accounts, auditKey(key), key + ':bootstrap-used', body.id, JSON.stringify(record), auditEntry(target, 'staff.bootstrap', body.id))
      : await redis('EVAL', saveWithAudit, 2, accounts, auditKey(key), body.id, previous,
        JSON.stringify(record), auditEntry(target, 'staff.' + body.action, body.id), actor.id, actor.raw);
    return saved ? res.json({ account: publicAccount(record), ...(code ? { code } : {}) })
      : res.status(409).json({ error: 'Account changed. Refresh and retry.' });
  } catch {
    return res.status(503).json({ error: 'Studio service unavailable.' });
  }
}
