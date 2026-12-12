import {createHmac, randomUUID, timingSafeEqual} from 'node:crypto';
import {active,today} from '../src/campaigns.js';
import {findPlace} from '../src/data.js';
import {promotionStorage} from '../lib/promotion-storage.js';
import {createPlacement, readReport, recordActivity} from '../lib/campaign-attribution.js';
import {readCampaignForm, seedDemoCampaign} from '../lib/campaign-forms.js';
import { campaignImagePath, campaignJpeg } from '../lib/campaign-image.js';
import { auditEntry, auditKey, namedAccounts, studioActor } from '../lib/studio-access.js';
import { allowedWrite } from '../lib/write-origin.js';

const saveNamedCampaign = `
 local prior = redis.call('HGET', KEYS[1], ARGV[1]) or ''
 if prior ~= ARGV[2] then return 0 end
 redis.call('HSET', KEYS[1], ARGV[1], ARGV[3])
 redis.call('LPUSH', KEYS[2], ARGV[4])
 redis.call('LTRIM', KEYS[2], 0, 1999)
 return 1
`;
const replaceRecord = "if redis.call('HGET',KEYS[1],ARGV[1])==ARGV[2] then redis.call('HSET',KEYS[1],ARGV[1],ARGV[3]) return 1 end return 0";
const auth=(a,b)=>Boolean(a&&b)&&timingSafeEqual(digest(a),digest(b));
const digest=v=>createHmac('sha256','compare').update(String(v)).digest();
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 const storage=promotionStorage();
 const {mode,adminKey,redis,key,isPreview}=storage;
 if(mode==='preview')return res.status(200).json({mode});
 if(mode==='unavailable')return res.status(503).json({error:'Campaign service unavailable'});
 const named=namedAccounts();
 const token=store=>createHmac('sha256',adminKey).update(store).digest('base64url');
 try {
 const actor=named ? await studioActor(req,storage) : null;
 const admin=named ? actor?.role==='marketing' : auth(req.headers.authorization?.replace(/^Bearer /,''),adminKey);
 const save=async (campaign,previous,action)=>{
   if(named)return redis('EVAL',saveNamedCampaign,2,key,auditKey(key),
     campaign.id,previous,JSON.stringify(campaign),auditEntry(actor,'campaign.'+action,campaign.id));
   if(!previous)return redis('HSET',key,campaign.id,JSON.stringify(campaign));
   return redis('EVAL',replaceRecord,1,key,campaign.id,previous,JSON.stringify(campaign));
 };
 if(req.method==='GET'){
 if((req.query.studio||req.query.report)&&!admin)return res.status(401).json({error:'Marketing access required'});
 if(req.query.report){
 const report=await readReport(storage,req.query.end);
 return report?res.json(report):res.status(400).json({error:'Choose a valid report end date'});
 }
 const rows=(await redis('HVALS',key)).map(JSON.parse);
 const counts=req.query.studio?await redis('HGETALL',key+':metrics'):[];
 const metrics={};for(let i=0;i<counts.length;i+=2)metrics[counts[i]]=Number(counts[i+1]);
 const day=today();
 const items = req.query.studio ? rows : rows.filter(c => c.status === 'approved' && c.start <= day)
   .map(({ photo, ...record }) => ({
     ...record, ...(campaignJpeg(photo) ? { imageUrl: campaignImagePath(record.id) } : {}),
   }));
 if(!req.query.studio && !req.query.report && !req.headers?.cookie && !req.headers?.authorization)
   res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=10');
 return res.json({mode,metrics,items,...(isPreview?{isPreview}: {}),...(named?{namedAccounts:true}:{})});
 }
 if(req.method!=='POST')return res.status(405).end();
 const b=req.body||{};
 if(!allowedWrite(req)) {
   return res.status(403).json({error:'Use the Newmarket app to submit this request.'});
 }
 if(b.action==='metric'){
 const status=await recordActivity(storage,b);
 return status===200?res.json({ok:true}):res.status(status).end();
 }
 const canSubmit=b.action==='submit' && (named
   ? actor?.role==='retailer' && actor.store===b.store
   : findPlace(b.store)&&auth(b.token,token(b.store)));
 if(!admin && !canSubmit)return res.status(403).json({error:'Access denied'});
 if(b.action==='placement'){
 const placement=await createPlacement(storage,b);
 return placement?res.json({placement}):res.status(400).json({error:'Choose an approved campaign and a valid placement'});
 }
 if(!named&&b.action==='invite'&&findPlace(b.store))return res.json({token:token(b.store)});
 if(b.action==='demo'){
 if(!isPreview)return res.status(403).json({error:'Demo campaigns are available in the shared preview.'});
 return res.json({id:await seedDemoCampaign(storage)});
 }
 if(b.action==='submit'||b.action==='edit'){
 if(b.action==='submit'){
 const {fields,error}=readCampaignForm(b);
 if(error)return res.status(400).json({error});
 const c={photo:'',...fields,id:randomUUID(),status:'submitted',featured:false};
 const created=await save(c,'','submit');
 return created?res.json({ok:true,id:c.id}):res.status(409).json({error:'Campaign changed. Refresh and retry.'});
 }
 if(typeof b.id!=='string')return res.status(400).json({error:'Choose a campaign.'});
 const previous=await redis('HGET',key,b.id);
 if(!previous)return res.status(404).json({error:'Campaign unavailable'});
 const c=JSON.parse(previous);
 const published=named&&c.status==='approved';
 if(!published&&c.status!=='submitted')return res.status(409).json({error:'This campaign can no longer be edited.'});
 const values=published?{...c,title:b.title,cover:b.cover,...(b.photo!==undefined?{photo:b.photo}:{})}:b;
 const {fields,error}=readCampaignForm(values);
 if(error)return res.status(400).json({error});
 const changed=await save({...c,...fields},previous,'edit');
 return changed?res.json({ok:true,id:c.id}):res.status(409).json({error:'Campaign changed. Refresh and retry.'});
 }
 const statuses={approve:'approved',withdraw:'withdrawn',feature:'approved'};
 if(!Object.hasOwn(statuses,b.action))return res.status(400).end();
 if(typeof b.id!=='string')return res.status(400).json({error:'Choose a campaign.'});
 const previous=await redis('HGET',key,b.id);
 if(!previous)return res.status(404).end();
 const c=JSON.parse(previous); if(b.action==='feature'&&!active(c))return res.status(400).json({error:'Feature a live campaign'});
 if(b.action==='feature')c.featuredAt=Date.now();
 c.status=statuses[b.action];c.featured=b.action==='feature'||(b.action==='approve'&&c.featured);
 const ok=await save(c,previous,b.action);
 return res.status(ok?200:409).json(ok?{ok:true}:{error:'Campaign changed. Refresh and retry.'});
 }catch{return res.status(503).json({error:'Campaign service unavailable'});}
}
