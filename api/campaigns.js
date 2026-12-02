import {createHmac, randomUUID, timingSafeEqual} from 'node:crypto';
import {active,today} from '../src/campaigns.js';
import {findPlace} from '../src/data.js';
import {promotionStorage} from '../lib/promotion-storage.js';
import {createPlacement, readReport, recordActivity} from '../lib/campaign-attribution.js';
import {readCampaignForm, seedDemoCampaign} from '../lib/campaign-forms.js';
const replaceRecord = "if redis.call('HGET',KEYS[1],ARGV[1])==ARGV[2] then redis.call('HSET',KEYS[1],ARGV[1],ARGV[3]) return 1 end return 0";
const auth=(a,b)=>Boolean(a&&b)&&timingSafeEqual(digest(a),digest(b));
const digest=v=>createHmac('sha256','compare').update(String(v)).digest();
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 const storage=promotionStorage();
 const {mode,adminKey,redis,key,isPreview}=storage;
 if(mode==='preview')return res.status(200).json({mode});
 if(mode==='unavailable')return res.status(503).json({error:'Campaign service unavailable'});
 const admin=auth(req.headers.authorization?.replace(/^Bearer /,''),adminKey);
 const token=store=>createHmac('sha256',adminKey).update(store).digest('base64url');
 try {
 if(req.method==='GET'){
 if((req.query.studio||req.query.report)&&!admin)return res.status(401).json({error:'Marketing key required'});
 if(req.query.report){
 const report=await readReport(storage,req.query.end);
 return report?res.json(report):res.status(400).json({error:'Choose a valid report end date'});
 }
 const rows=(await redis('HVALS',key)).map(JSON.parse);
 const counts=req.query.studio?await redis('HGETALL',key+':metrics'):[];
 const metrics={};for(let i=0;i<counts.length;i+=2)metrics[counts[i]]=Number(counts[i+1]);
 const day=today();
 return res.json({mode,metrics,items:req.query.studio?rows:rows.filter(c=>c.status==='approved'&&c.start<=day),...(isPreview?{isPreview}: {})});
 }
 if(req.method!=='POST')return res.status(405).end();
 const b=req.body||{};
 if(b.action==='metric'){
 const status=await recordActivity(storage,b);
 return status===200?res.json({ok:true}):res.status(status).end();
 }
 if(!admin && !(b.action==='submit' && findPlace(b.store)&&auth(b.token,token(b.store))))return res.status(403).json({error:'Access denied'});
 if(b.action==='placement'){
 const placement=await createPlacement(storage,b);
 return placement?res.json({placement}):res.status(400).json({error:'Choose an approved campaign and a valid placement'});
 }
 if(b.action==='invite'&&findPlace(b.store))return res.json({token:token(b.store)});
 if(b.action==='demo'){
 if(!isPreview)return res.status(403).json({error:'Demo campaigns are available in the shared preview.'});
 return res.json({id:await seedDemoCampaign(storage)});
 }
 if(b.action==='submit'||b.action==='edit'){
 const {fields,error}=readCampaignForm(b);
 if(error)return res.status(400).json({error});
 if(b.action==='submit'){
 const c={photo:'',...fields,id:randomUUID(),status:'submitted',featured:false};
 await redis('HSET',key,c.id,JSON.stringify(c));
 return res.json({ok:true,id:c.id});
 }
 const previous=await redis('HGET',key,b.id);
 if(!previous)return res.status(404).json({error:'Campaign unavailable'});
 const c=JSON.parse(previous);
 if(c.status!=='submitted')return res.status(409).json({error:'Only campaigns awaiting review can be edited.'});
 const changed=await redis('EVAL',replaceRecord,1,key,c.id,previous,JSON.stringify({...c,...fields}));
 return changed?res.json({ok:true,id:c.id}):res.status(409).json({error:'Campaign changed. Refresh and retry.'});
 }
 const statuses={approve:'approved',withdraw:'withdrawn',feature:'approved'};
 if(!Object.hasOwn(statuses,b.action))return res.status(400).end();
 const previous=await redis('HGET',key,b.id);
 if(!previous)return res.status(404).end();
 const c=JSON.parse(previous); if(b.action==='feature'&&!active(c))return res.status(400).json({error:'Feature a live campaign'});
 if(b.action==='feature')c.featuredAt=Date.now();
 c.status=statuses[b.action];c.featured=b.action==='feature'||(b.action==='approve'&&c.featured);
 const ok=await redis('EVAL',replaceRecord,1,key,c.id,previous,JSON.stringify(c));
 return res.status(ok?200:409).json(ok?{ok:true}:{error:'Campaign changed. Refresh and retry.'});
 }catch{return res.status(503).json({error:'Campaign service unavailable'});}
}
