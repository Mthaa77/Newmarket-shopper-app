import {createHmac, randomUUID, timingSafeEqual} from 'node:crypto';
import {active,today} from '../src/campaigns.js';
import {findPlace} from '../src/data.js';
import {promotionStorage} from '../lib/promotion-storage.js';
import {createPlacement, readReport, recordActivity} from '../lib/campaign-attribution.js';
import {readCampaignForm, seedDemoCampaign} from '../lib/campaign-forms.js';
import { campaignImagePath, campaignJpeg } from '../lib/campaign-image.js';
import { auditEntry, auditKey, namedAccounts, studioActor } from '../lib/studio-access.js';
import { presentationEnabled } from '../lib/showcase.js';
import { allowedWrite } from '../lib/write-origin.js';

const saveNamedCampaign = `
 local prior = redis.call('HGET', KEYS[1], ARGV[1]) or ''
 if prior ~= ARGV[2] then
   if ARGV[2] == '' and ARGV[5] ~= '' and prior ~= '' and cjson.decode(prior).requestFingerprint == ARGV[5] then return 2 end
   return 0
 end
 if ARGV[6] == 'feature' then
   local records = redis.call('HGETALL',KEYS[1])
   for i=1,#records,2 do
     local other = cjson.decode(records[i+1])
     if other.featured and other.id ~= ARGV[1] then
       other.featured=false
       other.revision=(other.revision or 0)+1
       redis.call('HSET',KEYS[1],records[i],cjson.encode(other))
     end
   end
 end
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
 // The shopper catalogue and anonymous metrics never need a staff session.
 const needsAccess=req.method==='GET' ? req.query.studio||req.query.report : req.body?.action!=='metric';
 const actor=named && needsAccess ? await studioActor(req,storage) : null;
 const admin=named ? actor?.role==='marketing' : auth(req.headers.authorization?.replace(/^Bearer /,''),adminKey);
 const save=async (campaign,previous,action)=>{
   if(named)return redis('EVAL',saveNamedCampaign,2,key,auditKey(key),
     campaign.id,previous,JSON.stringify({...campaign,revision:(campaign.revision||0)+1,updatedAt:new Date().toISOString()}),
     auditEntry(actor,'campaign.'+action,campaign.id),campaign.requestFingerprint||'',action);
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
   .map(({id,store,title,terms,start,end,period,cover,status,featured,featuredAt,passLimit,demo,preview,photo,presentation}) => ({
     id,store,title,terms,start,end,period,cover,status,featured,featuredAt,passLimit,demo,preview,presentation,
     ...(campaignJpeg(photo) ? { imageUrl: campaignImagePath(id) } : {}),
   }));
 if(!isPreview && !req.query.studio && !req.query.report && !req.headers?.cookie && !req.headers?.authorization)
   res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=10');
 return res.json({mode,metrics,items,...(isPreview?{isPreview}: {}),...(named?{namedAccounts:true}:{}),...(presentationEnabled(storage)?{presentation:true}:{})});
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
 const resubmitting = b.action==='resubmit' && named && actor?.role==='retailer' && actor.store===b.store;
 if(!admin && !canSubmit && !resubmitting)return res.status(403).json({error:'Access denied'});
 if(b.action==='placement'){
 const placement=await createPlacement(storage,b);
 return placement?res.json({placement}):res.status(400).json({error:'Choose an approved campaign and a valid placement'});
 }
 if(!named&&b.action==='invite'&&findPlace(b.store))return res.json({token:token(b.store)});
 if(b.action==='demo'){
 if(!isPreview || presentationEnabled(storage))return res.status(403).json({error:'Demo campaigns are available in the shared preview.'});
 return res.json({id:await seedDemoCampaign(storage)});
 }
 if(b.action==='submit'||b.action==='edit'||resubmitting){
 if(b.action==='submit'){
 const {fields,error}=readCampaignForm(b);
 if(error)return res.status(400).json({error});
 if(fields.end<today())return res.status(400).json({error:'Choose an end date today or later.'});
 const c={photo:'',...fields,id:randomUUID(),status:'submitted',featured:false};
 if(presentationEnabled(storage))c.presentation=true;
 // Identical retries of this form in the same account cannot create another offer.
 if(named && b.requestId!==undefined){
   if(typeof b.requestId!=='string'||!/^[a-f0-9-]{36}$/.test(b.requestId))return res.status(400).json({error:'Start a new submission.'});
   const identity=JSON.stringify([key,actor.id,b.requestId,fields]);
   const ref=createHmac('sha256',adminKey).update(identity).digest('hex');
   c.id=[ref.slice(0,8),ref.slice(8,12),ref.slice(12,16),ref.slice(16,20),ref.slice(20,32)].join('-');
   c.requestFingerprint=ref;
 }
 const created=await save(c,'','submit');
 return created?res.json({ok:true,id:c.id}):res.status(409).json({error:'Campaign changed. Refresh and retry.'});
 }
 if(typeof b.id!=='string')return res.status(400).json({error:'Choose a campaign.'});
 const previous=await redis('HGET',key,b.id);
 if(!previous)return res.status(404).json({error:'Campaign unavailable'});
 const c=JSON.parse(previous);
 if(resubmitting && c.store!==actor.store)return res.status(403).json({error:'Use your own store.'});
 if(b.revision!==undefined && b.revision!==(c.revision||0))return res.status(409).json({error:'This offer changed. Refresh the campaign before editing.'});
 if(resubmitting && c.status!=='changes')return res.status(409).json({error:'This offer is no longer awaiting changes.'});
 const published=named&&c.status==='approved';
 if(!resubmitting&&!published&&c.status!=='submitted')return res.status(409).json({error:'This campaign can no longer be edited.'});
 const values=published?{...c,title:b.title,cover:b.cover,...(b.photo!==undefined?{photo:b.photo}:{})}:b;
 const {fields,error}=readCampaignForm(values);
 if(error)return res.status(400).json({error});
 if(!published && fields.end<today())return res.status(400).json({error:'Choose an end date today or later.'});
 const updated={...c,...fields};
 if(resubmitting){updated.status='submitted';delete updated.reviewNote;}
 const changed=await save(updated,previous,b.action);
 return changed?res.json({ok:true,id:c.id}):res.status(409).json({error:'Campaign changed. Refresh and retry.'});
 }
 const statuses={approve:'approved',withdraw:'withdrawn',feature:'approved',...(named?{changes:'changes'}:{})};
 if(!Object.hasOwn(statuses,b.action))return res.status(400).end();
 if(typeof b.id!=='string')return res.status(400).json({error:'Choose a campaign.'});
 const previous=await redis('HGET',key,b.id);
 if(!previous)return res.status(404).end();
 const c=JSON.parse(previous);
 if(b.revision!==undefined && b.revision!==(c.revision||0))return res.status(409).json({error:'This offer changed. Refresh before reviewing it.'});
 if(c.status==='withdrawn'||(['approve','changes'].includes(b.action)&&c.status!=='submitted'))return res.status(409).json({error:'That decision is no longer available. Refresh the queue.'});
 if(b.action==='approve'&&c.end<today())return res.status(409).json({error:'Update the end date before approval.'});
 if(b.action==='changes'){
   if(typeof b.note!=='string'||!b.note.trim()||b.note.length>400)return res.status(400).json({error:'Describe the requested changes in up to 400 characters.'});
   c.reviewNote=b.note.trim();
 }
 if(b.action==='feature'&&!active(c))return res.status(400).json({error:'Feature a live campaign'});
 if(b.action==='feature')c.featuredAt=Date.now();
 c.status=statuses[b.action];c.featured=b.action==='feature'||(b.action==='approve'&&c.featured);
 const ok=await save(c,previous,b.action);
 return res.status(ok?200:409).json(ok?{ok:true}:{error:'Campaign changed. Refresh and retry.'});
 }catch{return res.status(503).json({error:'Campaign service unavailable'});}
}
