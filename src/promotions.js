import { campaignImage } from './image-assets.js';
import {places,findPlace} from './data.js';
import {safe,mapHref,pathFor,link,heading,icon} from './ui.js';
import {active,ordered,covers,samples,today} from './campaigns.js';
import { placementId, reportCsv, reportRows } from './campaign-report.js';
import { placementPath, reportStoreName, studioTools } from './studio-tools.js';
import { wayfindingPoint } from './wayfinding-points.js';
import { claimFromPage, passPanel, passRequest, passStudio } from './weekend-pass.js';
let items=[],mode='loading',admin='',inbox=[];
let metrics={};
let previewDeployment = false;
let issuedStaffKey;
let report, chosenCampaign = '', latestPlacement, signPoint = '';
const visitSources = new Map();

export function rememberPlacement(id, source, point) {
 if (!placementId(source)) return;
 const placement = { id: source, point: wayfindingPoint(point)?.id || '' };
 visitSources.set(id, placement);
 try { sessionStorage.setItem('newmarket.placement.' + id, JSON.stringify(placement)); } catch {}
}

function visitSource(id) {
 if (visitSources.has(id)) return visitSources.get(id);
 try {
   const source = JSON.parse(sessionStorage.getItem('newmarket.placement.' + id) || 'null');
   if (placementId(source?.id)) return source;
 } catch {}
 return null;
}

export function track(id,event){
 if(!items.some(c=>c.id===id&&active(c)))return;
 if(mode==='live'){
   const source=visitSource(id);
   api({action:'metric',id,event,...(source?{source:source.id}:{})},'').catch(()=>{});
   return;
 }
 if(mode==='preview'){try{const counts=JSON.parse(localStorage.getItem('newmarket.preview.metrics')||'{}');const key=id+':'+event;counts[key]=(counts[key]||0)+1;localStorage.setItem('newmarket.preview.metrics',JSON.stringify(counts));metrics=counts;}catch{}}
}
export function trackMapEntry(point) {
 if (mode !== 'live' || !wayfindingPoint(point)) return false;
 api({ action: 'metric', event: 'map-entry', point }, '').catch(() => {});
 return true;
}
const draftKey='newmarket.studio.preview';
const live=()=>ordered(items.filter(c=>active(c)));
const pill=(href,label)=>link(href,label,'pill');
const act=(id,action,label)=>`<button class="pill" data-promo="${action}" data-id="${safe(id)}">${label}</button>`;
const img = campaignImage;
const displayDate=d=>new Intl.DateTimeFormat('en-ZA',{day:'numeric',month:'short',timeZone:'Africa/Johannesburg'}).format(new Date(d+'T12:00:00Z'));
export async function refresh(){
 let response;
 try{response=await fetch('/api/campaigns'); if(!response.ok&&response.status!==404)throw Error(); const data=response.status===404||response.headers.get('content-type')?.includes('text/html')?{mode:'preview'}:await response.json();
 mode=data.mode;
 previewDeployment=Boolean(data.isPreview);
 if(mode==='preview'){metrics=JSON.parse(localStorage.getItem('newmarket.preview.metrics')||'{}');const stored=JSON.parse(localStorage.getItem(draftKey)||'null');inbox=Array.isArray(stored)?stored:samples();items=inbox.filter(c=>c.status==='approved'&&c.start<=today());}
 else items=data.items||[];
 }catch{mode='error';items=[];}
}
function card(c){return `<a class="campaign-card" href="${pathFor('promotion',c.id)}"><img loading="lazy" src="${safe(img(c))}" alt=""><div><small>${safe(findPlace(c.store)?.name)} · ${c.preview||previewDeployment?'Preview':safe(c.period)}</small><h3>${safe(c.title)}</h3><span>Until ${displayDate(c.end)}　↗</span></div></a>`;}
export function heroPromotions() {
 return live().slice(0, 2).map(campaign => ({
   title: campaign.title,
   label: campaign.preview || previewDeployment ? 'Promotion preview' : findPlace(campaign.store)?.name || 'Promotion',
   description: `Until ${displayDate(campaign.end)}`,
   photo: img(campaign),
   href: pathFor('promotion', campaign.id),
   action: 'View promotion',
 }));
}
export function shelf(store){
 const rows=live().filter(c=>!store||c.store===store).slice(0,3);
 return rows.length?`<section class="campaign-section"><header><h2>${store?'Current promotions':'This week at Newmarket'}</h2>${pill('#/promotions','View all promotions')}</header><div class="campaign-grid">${rows.map(card).join('')}</div></section>`:'';
}
export function catalogue(period,group){
 const rows=live().filter(c=>(!period||period==='All'||c.period===period)&&(!group||group==='all'||findPlace(c.store)?.group===group));
 const selectedPeriod = period || 'All';
 const selectedGroup = group || 'all';
 const filterLink = (href, label, selected) => link(href, label, 'pill', selected ? 'aria-current="true"' : '');
 const periods = ['All','Weekly','Monthly'].map(value =>
   filterLink(pathFor('promotions',value,selectedGroup),value,value===selectedPeriod));
 const categories = Object.entries({all:'All categories',dine:'Dining',shop:'Shopping',entertain:'Lifestyle',services:'Services'}).map(([value,label]) =>
   filterLink(pathFor('promotions',selectedPeriod,value),label,value===selectedGroup));
 const filters = `<div class="offer-filters"><nav class="chips" aria-label="Promotion period">${periods.join('')}</nav><nav class="chips" aria-label="Store category">${categories.join('')}</nav></div>`;
 let results;
 if(rows.length){
   results = `<p class="offer-count">${rows.length} current ${rows.length===1?'promotion':'promotions'}</p><div class="campaign-grid offer-gallery">${rows.map(card).join('')}</div>`;
 }else{
   const message = mode==='loading'?'Loading promotions…':mode==='error'?'Promotions are temporarily unavailable.':'No current promotions in this selection.';
   const reset = mode!=='loading' && mode!=='error' && (selectedPeriod!=='All'||selectedGroup!=='all') ? pill('#/promotions','Clear filters') : '';
   results = `<div class="offer-empty"><p>${message}</p>${reset}</div>`;
 }
 return heading('Promotions','Find weekly specials and monthly offers, then save your picks for your next visit.') + filters + results;
}
export function detail(id,state){
 const c=items.find(x=>x.id===id);if(!c)return heading(mode==='loading'?'Loading promotion…':'Promotion unavailable','')+pill('#/promotions','Browse current promotions');
 const store=findPlace(c.store),on=active(c);
 const source=visitSource(id);
 const point=wayfindingPoint(source?.point);
 const sharePath=source?placementPath({campaign:c.id,id:source.id}):'/p/'+c.id;
 const url=new URL(mode==='live'?sharePath:pathFor('promotion',id),location.href);
 const directions=point?pathFor('navigate','from',point.id,store.id):mapHref(store);
 return `<article class="campaign-detail"><img src="${safe(img(c))}" alt=""><div><small>${c.preview||previewDeployment?'Preview campaign · ':''}${safe(store.name)} · ${safe(c.period)}</small><h1>${safe(c.title)}</h1><p>${on?'Valid':'Offer ended'} · ${displayDate(c.start)} – ${displayDate(c.end)}</p><p>${safe(c.terms)}</p><div class="detail-actions">${on?act(id,'bookmark',state.bookmarks.includes(id)?'Remove saved offer':'Save offer'):''}${pill(directions,'Find this store')}${pill(pathFor('support'),'Get help with this offer')}${act(store.id,'stop',state.wander.includes(store.id)?'Open My Visit':'Add store to My Visit')}${link('https://wa.me/?text='+encodeURIComponent(c.title+' · '+store.name+' · until '+displayDate(c.end)+' '+url),'Share on WhatsApp','pill','target="_blank" rel="noopener noreferrer"')}</div></div></article>` + (mode === 'live' ? passPanel(c, on) : '');
}
export function saved(state){return '<h2>Saved offers</h2>'+ (state.bookmarks.length?state.bookmarks.map(id=>{const c=items.find(x=>x.id===id);return c?pill(pathFor('promotion',id),safe(c.title)+(active(c)?'':' · Ended')):act(id,'bookmark','Remove unavailable offer');}).join(' '):'<p>Save an offer and it’ll be here when you’re ready to shop.</p>');}
export function matches(q){const query=q?.toLowerCase().trim();return query?live().filter(c=>(c.title+' '+findPlace(c.store)?.name).toLowerCase().includes(query)).map(c=>pill(pathFor('promotion',c.id),safe(c.title))).join(' '):'';}
function form(store){return `<form class="campaign-form" id="campaign-submit"><label>Store<select name="store" ${store?'disabled':''}>${(store?[findPlace(store)].filter(Boolean):places).map(p=>`<option value="${p.id}">${safe(p.name)}</option>`).join('')}</select></label><label>Offer headline<input required name="title" maxlength="100"></label><label>Terms and how to use the offer<textarea required name="terms" maxlength="1200" aria-describedby="campaign-terms-help"></textarea><small id="campaign-terms-help">Include the participating branch, how to redeem, and any exclusions or stock limits.</small></label><label>Campaign type<select name="period"><option>Weekly</option><option>Monthly</option></select></label><label>Starts<input type="date" required name="start" value="${today()}"></label><label>Ends<input type="date" required name="end" min="${today()}"></label><label>Default cover<select name="cover">${covers.map(key=>`<option value="${key}">${['dining','coffee'].includes(key) ? 'Mugg &amp; Bean' : ['groceries','shop'].includes(key) ? 'Newmarket exterior' : 'Newmarket interior'} · ${key}</option>`).join('')}</select></label><label>Retailer cover photo (optional)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label><p>Submissions go to the campaign review queue. Include only information intended for publication. ${pill(pathFor('privacy'),'Privacy notice')}</p><button class="pill primary">Submit for review</button></form>`;}
export function studio(store){
 if(mode==='loading'||mode==='error')return heading('Promotion Studio',mode==='loading'?'Loading…':'Campaign service unavailable');
 if(store)return findPlace(store)?heading('Submit a promotion',findPlace(store).name)+form(store):heading('Unknown store','');
 const intro=heading('Promotion Studio',mode==='preview'?'Device-only preview · campaigns and submissions stay in this browser.':previewDeployment?'Shared preview · campaigns and reports are for testing.':'Newmarket marketing workspace');
 if(mode==='live'&&!admin)return intro+'<form class="campaign-form" id="studio-login"><label>Marketing access key<input required type="password" name="key"></label><button class="pill primary">Open studio</button></form>';
 const tools=mode==='live'
   ? passStudio(inbox,issuedStaffKey)+studioTools(inbox,{report,chosenCampaign,latestPlacement,signPoint})
   : '';
 return intro+tools+`<h2>Campaign calendar</h2><div class="rows">${[...inbox].sort((a,b)=>a.start.localeCompare(b.start)).map(c=>`<article class="studio-row"><strong>${safe(c.title)}</strong><p>${safe(findPlace(c.store)?.name)} · ${safe(c.start)} – ${safe(c.end)} · ${c.status==='approved'?(active(c)?'Live':c.start>today()?'Scheduled':'Ended'):safe(c.status)}${c.featured?' · Featured':''}</p><img width="120" src="${safe(img(c))}" alt="Campaign cover"><p>${safe(c.terms)}</p><p>${['view','save','share','map'].map(k=>safe(k)+' taps: '+(metrics[c.id+':'+k]||0)).join(' · ')}</p>${c.status==='submitted'?act(c.id,'approve','Approve and schedule'):''}${active(c)?act(c.id,'feature','Feature on Home'):''}${c.status!=='withdrawn'?act(c.id,'withdraw','Withdraw'):''}</article>`).join('')||'No campaigns yet.'}</div><h2>Retailer submission link</h2><form id="invite" class="campaign-form"><select aria-label="Retailer" name="store">${places.map(p=>`<option value="${p.id}">${safe(p.name)}</option>`).join('')}</select><button class="pill">Generate link</button><output></output></form><h2>New campaign</h2>${form()}`;
}
async function api(body,login=admin,query='?studio=1'){
 const r=await fetch(body?'/api/campaigns':'/api/campaigns'+query,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(login?{Authorization:'Bearer '+login}:{})},...(body?{body:JSON.stringify(body),keepalive:body.action==='metric'}:{})});
 const data=await r.json().catch(()=>null);
 if(!r.ok||!data)throw Error(data?.error||'Campaign request failed');
 return data;
}
const loadReport = (end = report?.ends || today(), key = admin) => api(null,key,'?report=1&end='+encodeURIComponent(end));

export function downloadReport() {
 if (!report) return;
 const rows = reportRows(inbox, report.placements, report.activity, chosenCampaign);
 const url = URL.createObjectURL(new Blob(['\uFEFF',reportCsv(rows, report.starts, report.ends, reportStoreName)],{type:'text/csv;charset=utf-8'}));
 const anchor = document.createElement('a');
 anchor.href = url;
 anchor.download = 'newmarket-campaign-report-' + report.ends + '.csv';
 anchor.click();
 setTimeout(() => URL.revokeObjectURL(url),1000);
}

export function selectPlacement(id) {
 latestPlacement = report?.placements.find(placement => placement.id === id);
}
async function mutate(b){
 if(mode==='live'){await api(b);await refresh();if(admin){const studioData=await api();inbox=studioData.items;metrics=studioData.metrics;}return;}
 if(mode!=='preview')throw Error('Campaign service unavailable');
 if(b.action==='submit')inbox.push({...b,id:crypto.randomUUID(),status:'submitted',featured:false,preview:true});
 else{const c=inbox.find(c=>c.id===b.id);if(!c)throw Error('Campaign unavailable');if(b.action==='feature'){inbox.forEach(x=>x.featured=false);c.featured=true;}else c.status=b.action==='approve'?'approved':'withdrawn';}
 localStorage.setItem(draftKey,JSON.stringify(inbox));await refresh();
}
async function coverPhoto(file){
 if(!file?.size)return ''; if(file.size>8000000)throw Error('Choose an image below 8 MB');
 const image=await createImageBitmap(file);const canvas=document.createElement('canvas');const scale=Math.min(1,800/image.width,800/image.height);canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);image.close();return canvas.toDataURL('image/jpeg',.7);
}
export async function handleForm(form,route){
 const b=Object.fromEntries(new FormData(form));
 if(form.id==='studio-login'){
   const [data,activity]=await Promise.all([api(null,b.key),loadReport(today(),b.key)]);
   inbox=data.items;metrics=data.metrics;admin=b.key;report=activity;
   return 'Studio opened';
 }
 if(form.id==='pass-settings'){
   await passRequest({ action:'settings', campaign:b.campaign, limit:Number(b.limit) }, admin);
   const data=await api();
   inbox=data.items;
   await refresh();
   return 'Voucher limit saved';
 }
 if(form.id==='pass-staff-key'){
   const { staffKey }=await passRequest({ action:'staff-key', store:b.store }, admin);
   issuedStaffKey={ store:b.store, key:staffKey };
   return 'New staff key issued';
 }
 if(form.id==='studio-placement'){
   const {campaign,...fields}=b;
   const {placement}=await api({...fields,id:campaign,action:'placement'});
   latestPlacement=placement;
   if(report)report.placements.push(placement);
   return 'Tracked link and QR code created';
 }
 if(form.id==='studio-report'){
   report=await loadReport(b.end);
   chosenCampaign=b.campaign;
   return 'Report updated';
 }
 if(form.id==='studio-sign'){
   signPoint=wayfindingPoint(b.point)?.id||'';
   return 'Wayfinding QR code ready';
 }
 if(form.id==='invite'){const token=mode==='live'?(await api({action:'invite',store:b.store})).token:'preview';form.querySelector('output').textContent=new URL(pathFor('submit-promotion',b.store,token),location.href).href;return '';}
 if(b.end<b.start)throw Error('End date must be on or after start date');
 b.photo=await coverPhoto(b.photo);await mutate({...b,store:route[0]==='submit-promotion'?route[1]:b.store,token:route[2],action:'submit'});form.reset();return 'Campaign submitted for review';
}
export const moderate=(id,action)=>mutate({id,action});

export const claimWeekendPass = id => claimFromPage(id, visitSource(id)?.id);
