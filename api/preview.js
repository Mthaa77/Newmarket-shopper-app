import {categoryImage} from '../src/image-assets.js';
import {safe} from '../src/ui.js';
import {today} from '../src/campaigns.js';
import {findPlace} from '../src/data.js';
import {campaignKey,promotionStorage} from '../lib/promotion-storage.js';
export default async function handler(req,res){
 const id=String(req.query.id||'');
 if(!/^[a-f0-9-]{36}$/.test(id))return res.status(404).end();
 res.setHeader('Cache-Control','no-store');
 const {mode,redis}=promotionStorage();
 if(mode==='preview')return res.redirect(302,'/#/promotions');
 if(mode==='unavailable')return res.status(503).send('Promotion temporarily unavailable');
 try{
 const c=JSON.parse(await redis('HGET',campaignKey,id));
 if(!c||c.status!=='approved'||c.start>today())return res.redirect(302,'/#/promotions');
 const title=c.title+' · '+findPlace(c.store).name, desc='Mall at Newmarket · '+c.start+' – '+c.end+' · '+c.terms;
 const origin='https://'+(process.env.VERCEL_PROJECT_PRODUCTION_URL||process.env.VERCEL_URL||'localhost');
 if(req.query.image==='1'&&c.photo){res.setHeader('Content-Type','image/jpeg');return res.send(Buffer.from(c.photo.split(',')[1],'base64'));}
 const image=c.photo?origin+'/api/preview?id='+id+'&image=1':origin+categoryImage(c.cover);
 res.setHeader('Content-Type','text/html; charset=utf-8');return res.send(`<!doctype html><html lang="en"><head><title>${safe(title)}</title><meta property="og:title" content="${safe(title)}"><meta property="og:description" content="${safe(desc)}"><meta property="og:image" content="${safe(image)}"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><a href="/#/promotion/${id}">View ${safe(title)}</a><script>location.replace('/#/promotion/${id}')</script></body></html>`);
 }catch{return res.status(503).send('Promotion temporarily unavailable');}
}
