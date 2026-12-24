import {namedAccounts, studioActor} from '../lib/studio-access.js';
import {campaignCover} from '../src/image-assets.js';
import {safe} from '../src/ui.js';
import {today} from '../src/campaigns.js';
import {findPlace} from '../src/data.js';
import {promotionStorage} from '../lib/promotion-storage.js';
import {findPlacement} from '../lib/campaign-attribution.js';
import {requestOrigin} from '../lib/request-origin.js';
import {campaignImagePath, campaignJpeg} from '../lib/campaign-image.js';
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).end();
 const id=typeof req.query.id==='string'?req.query.id:'';
 if(!/^[a-f0-9-]{36}$/.test(id))return res.status(404).end();
 res.setHeader('Cache-Control','no-store');
 const storage=promotionStorage();
 const {mode,redis,key}=storage;
 if(mode==='preview')return res.redirect(302,'/#/promotions');
 if(mode==='unavailable')return res.status(503).send('Promotion temporarily unavailable');
 try{
 const c=JSON.parse(await redis('HGET',key,id));
 if(req.query.staff==='1'){
   if(!namedAccounts() || req.query.image!=='1' || !c)return res.status(404).end();
   const actor=await studioActor(req,storage);
   if(!actor || (actor.role!=='marketing' && !(actor.role==='retailer' && actor.store===c.store)))
     return res.status(404).end();
 }else if(!c||c.status!=='approved'||c.start>today())return res.redirect(302,'/#/promotions');
 const title=(storage.isPreview?'Preview · ':'')+c.title+' · '+(findPlace(c.store)?.name||'Mall at Newmarket'), desc='Mall at Newmarket · '+c.start+' – '+c.end+' · '+c.terms;
 const origin=requestOrigin(req);
 const photo=campaignJpeg(c.photo);
 if(req.query.image==='1'){
   if(!photo)return res.redirect(302,campaignCover(c.cover));
   res.setHeader('Content-Type','image/jpeg');
   res.setHeader('X-Content-Type-Options','nosniff');
   return res.send(photo);
 }
 const placement=await findPlacement(storage,req.query.s,id);
 const target='/#/promotion/'+id+(placement?'/'+placement.id+(placement.point?'/'+placement.point:''):'');
 const image=origin+(photo?campaignImagePath(id):campaignCover(c.cover));
 res.setHeader('Content-Type','text/html; charset=utf-8');return res.send(`<!doctype html><html lang="en"><head><title>${safe(title)}</title><meta name="author" content="Carter Digitals"><meta property="og:site_name" content="Carter Digitals"><meta property="og:title" content="${safe(title)}"><meta property="og:description" content="${safe(desc)}"><meta property="og:image" content="${safe(image)}"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><a id="offer" href="${safe(target)}">View ${safe(title)}</a><script defer src="/public/open-offer.js"></script></body></html>`);
 }catch{return res.status(503).send('Promotion temporarily unavailable');}
}
