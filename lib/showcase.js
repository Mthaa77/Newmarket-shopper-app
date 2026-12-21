// Presentation data belongs to an explicitly configured, isolated preview.
// The browser never receives the configured digest or a role grant in a URL.
import { createHash, timingSafeEqual } from 'node:crypto';
import { today } from '../src/campaigns.js';

const sha = text => createHash('sha256').update(text).digest('hex');
const actors = {
  marketing: {id:'demo.marketing', name:'Newmarket marketing', role:'marketing', store:''},
  retailer: {id:'demo.retailer', name:'Mugg & Bean team', role:'retailer', store:'mugg-and-bean'},
};
export const reservedId = id => Object.values(actors).some(a => a.id === id);
export function presentationEnabled(storage) {
  return storage.isPreview === true && process.env.VERCEL_ENV === 'preview' &&
    process.env.PROMOTION_NAMED_ACCOUNTS === '1' &&
    /^showcase-[a-z0-9-]{3,30}$/.test(process.env.PROMOTIONS_PREVIEW_NAMESPACE || '') &&
    /^[a-f0-9]{64}$/.test(process.env.NEWMARKET_PRESENTER_HASH || '');
}
export function presenterCodeValid(storage, code) {
  if (!presentationEnabled(storage) || typeof code !== 'string' || code.length < 16 || code.length > 80) return false;
  return timingSafeEqual(Buffer.from(sha(code)),Buffer.from(process.env.NEWMARKET_PRESENTER_HASH));
}
export function presenter(storage, role) {
  if (!presentationEnabled(storage) || !Object.hasOwn(actors,role) || typeof role !== 'string') return null;
  const record = actors[role];
  return {...record, presenter:true, active:true,
    codeHash:sha([storage.key,record.id,process.env.NEWMARKET_PRESENTER_HASH].join('|'))};
}

const examples = [
  ['1','mugg-and-bean','Coffee for two','coffee','approved',0,30,40],
  ['2','food-lovers-market','Market basket favourites','groceries','approved',0,18],
  ['3','virgin-active','Try a class at Newmarket','fitness','approved',0,6],
  ['4','woolworths','The summer edit','shop','approved',4,24],
  ['5','mugg-and-bean','A little extra with lunch','dining','submitted',0,20],
];
function exampleRows() {
  const now = new Date(today()+'T12:00:00Z');
  const date = days => today(new Date(+now + days * 86400000));
  return examples.map(([n,store,title,cover,status,start,end,passLimit=0])=>({
    id:'5ef83cd7-6f4f-4aba-a8df-dce69054000'+n,store,title,cover,period:end>7?'Monthly':'Weekly',
    status,passLimit,start:date(start),end:date(end),photo:'',revision:1,
    featured:n==='1',presentation:true,
    terms:'Presentation example only. No purchase, discount or reward is available in store.',
  }));
}

// First authenticated rehearsal populates examples once. Reopening or switching
// roles never overwrites campaign edits, extends expired offers or resets counts.
const prepare = `
  for i=1,4,2 do
    local raw = redis.call('HGET',KEYS[1],ARGV[i])
    if raw and not cjson.decode(raw).presenter then return 0 end
  end
  redis.call('HSET',KEYS[1],ARGV[1],ARGV[2],ARGV[3],ARGV[4])
  for i=5,#ARGV,2 do redis.call('HSETNX',KEYS[2],ARGV[i],ARGV[i+1]) end
  return 1
`;
export async function preparePresentation(storage) {
  if (!presentationEnabled(storage)) throw Error('Presentation unavailable');
  const rows = [presenter(storage,'marketing'),presenter(storage,'retailer'),...exampleRows()];
  const ok = await storage.redis('EVAL',prepare,2,storage.key+':accounts',storage.key,
    ...rows.flatMap(row=>[row.id,JSON.stringify(row)]));
  if (!ok) throw Error('Presentation unavailable');
}
