import { randomBytes } from 'node:crypto';
import { campaignImagePath } from './campaign-image.js';
import { today, active, ordered } from '../src/campaigns.js';
import { interactionMetrics, metrics, placementId, placementTypes, reportDays } from '../src/campaign-report.js';
import { wayfindingPoint } from '../src/wayfinding-points.js';

export const activityKey = (key, day) => `${key}:activity:${day}`;
const placementsKey = key => `${key}:placements`;
export const activityLifetime = 60 * 60 * 24 * 180;

export async function findPlacement({ redis, key }, id, campaign) {
  if (!placementId(id)) return null;
  const placement = JSON.parse(await redis('HGET', placementsKey(key), id));
  return placement?.campaign === campaign ? placement : null;
}

export async function createPlacement({ redis, key }, body) {
  const { id, type, point } = body;
  const label = typeof body.label === 'string' ? body.label.trim() : '';
  if (typeof id !== 'string' || id.length > 50 || !label || label.length > 80 ||
      !Object.hasOwn(placementTypes, type) || (point && !wayfindingPoint(point))) return null;
  const campaign = JSON.parse(await redis('HGET', key, id));
  if (!campaign || campaign.status !== 'approved') return null;
  const placement = { id: randomBytes(6).toString('hex'), campaign: id, type, label, point: point || '' };
  const saved = await redis('HSETNX', placementsKey(key), placement.id, JSON.stringify(placement));
  if (!saved) throw new Error('Could not create a unique placement');
  return placement;
}

const countCampaignEvent = `
  redis.call('HINCRBY', KEYS[1], ARGV[1], 1)
  redis.call('HINCRBY', KEYS[2], ARGV[2], 1)
  redis.call('EXPIRE', KEYS[2], ARGV[3])
  return 1
`;
const countMapEntry = `
  redis.call('HINCRBY', KEYS[1], ARGV[1], 1)
  redis.call('EXPIRE', KEYS[1], ARGV[2])
  return 1
`;

export async function recordActivity(storage, { id, event, source, point }) {
  const { redis, key } = storage;
  const day = today();
  const daily = activityKey(key, day);
  if (event === 'map-entry') {
    if (!wayfindingPoint(point)) return 400;
    await redis('EVAL', countMapEntry, 1, daily, `map-entry:${point}`, activityLifetime);
    return 200;
  }
  if (!Object.hasOwn(interactionMetrics, event) || typeof id !== 'string' || id.length > 50) return 400;
  const raw = await redis('HGET', key, id);
  if (!raw || !active(JSON.parse(raw), day)) return 404;
  if (source !== undefined && !(await findPlacement(storage, source, id))) return 400;
  if (source === undefined) {
    // Preserve the existing all-time campaign totals alongside the dated report.
    source = 'direct';
  }
  await redis('EVAL', countCampaignEvent, 2, key + ':metrics', daily,
    `${id}:${event}`, `${id}:${source}:${event}`, activityLifetime);
  return 200;
}

export async function readReport({ redis, key }, end) {
  const days = reportDays(end);
  if (days.length === 0 || days.at(-1) > today()) return null;
  // Read placement labels and all seven days in one Redis snapshot. A
  // redemption cannot land between the totals and the chart's daily values.
  const [placements,...weeks]=await redis('EVAL',`
    local rows = {redis.call('HVALS',KEYS[1])}
    for i=2,#KEYS do rows[i]=redis.call('HGETALL',KEYS[i]) end
    return rows
  `,1+days.length,placementsKey(key),...days.map(day=>activityKey(key,day)));
  const activity = {};
  const series = [];
  for (const [index,fields] of weeks.entries()) {
    const counts = {view:0,save:0,share:0,map:0,claim:0,redeem:0};
    series.push({day:days[index],counts});
    for (let i = 0; i < fields.length; i += 2) {
      const metric = fields[i].split(':')[2];
      if (Object.hasOwn(counts,metric)) counts[metric] += Number(fields[i+1]);
      activity[fields[i]] = (activity[fields[i]] || 0) + Number(fields[i + 1]);
    }
  }
  return { starts: days[0], ends: days.at(-1), placements: placements.map(JSON.parse), series, activity };
}

// Read only the active campaign metadata and today's counters in one round trip.
// Uploaded artwork, staff records and unpublished campaigns stay off the board.
const boardSnapshot = `
  local offers = {}
  for _,row in ipairs(redis.call('HVALS', KEYS[1])) do
    local c = cjson.decode(row)
    if c.status=='approved' and c.start<=ARGV[1] and c['end']>=ARGV[1] then
      table.insert(offers, cjson.encode({
        id=c.id, store=c.store, title=c.title, cover=c.cover, start=c.start,
        featured=c.featured or false, featuredAt=c.featuredAt or 0,
        photo=type(c.photo)=='string' and #c.photo>0,
        revision=c.revision or 0
      }))
    end
  end
  return {offers,redis.call('HGETALL',KEYS[2])}
`;
export async function currentResults({redis,key}) {
  const asOf=Date.now();
  const day=today(new Date(asOf));
  const [offers,fields]=await redis('EVAL',boardSnapshot,2,key,activityKey(key,day),day);
  const campaigns=ordered(offers.map(raw=>{
    const {photo,revision,...offer}=JSON.parse(raw);
    const counts=Object.fromEntries(Object.keys(metrics).map(metric=>[metric,0]));
    const image=photo?{imageUrl:campaignImagePath(offer.id)+'&v='+revision}:{};
    return {...offer,...image,counts};
  }));
  const byId=new Map(campaigns.map(offer=>[offer.id,offer]));
  for(let i=0;i<fields.length;i+=2) {
    const [id,,metric]=fields[i].split(':');
    const counts=byId.get(id)?.counts;
    if (counts && Object.hasOwn(counts,metric)) counts[metric]+=Number(fields[i+1]);
  }
  return {day,asOf,campaigns};
}
