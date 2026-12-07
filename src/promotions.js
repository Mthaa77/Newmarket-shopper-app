import { photos } from './media.js';
import { campaignImage } from './image-assets.js';
import {places,findPlace} from './data.js';
import {safe,mapHref,pathFor,link,heading,icon} from './ui.js';
import {active,ordered,sampleOffer,samples,shopperOffers,today} from './campaigns.js';
import { placementId, reportCsv, reportRows } from './campaign-report.js';
import { placementPath, reportStoreName, studioPageHeading } from './studio-tools.js';
import { wayfindingPoint } from './wayfinding-points.js';
import { claimFromPage, passPanel, passRequest } from './weekend-pass.js';
import { refreshDirectory, refreshStaff, signInStaff, signOutAccount, staff, staffLogin, studioRequest, loadAdmin } from './studio-admin.js';
import { campaignComposer, studioHub, studioPath } from './studio-hub.js';
let items=[],mode='loading',admin='',inbox=[];
let metrics={};
let previewDeployment = false;
const marketing = () => admin || staff.account?.role === 'marketing';
let issuedStaffKey;
let report, week, invitation, chosenCampaign = '', latestPlacement, signPoint = '';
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
 const campaign=items.find(c=>c.id===id);
 if(!campaign || !active(campaign) || (mode==='live' && sampleOffer(campaign))) return;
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
 if(mode==='live') staff.enabled=Boolean(data.namedAccounts);
 if(mode==='preview'){metrics=JSON.parse(localStorage.getItem('newmarket.preview.metrics')||'{}');const stored=JSON.parse(localStorage.getItem(draftKey)||'null');inbox=Array.isArray(stored)?stored:samples();items=inbox.filter(c=>c.status==='approved'&&c.start<=today());}
 else items=shopperOffers(data.items || []);
 }catch{mode='error';items=[];}
}
export async function initialisePromotions() {
 await Promise.all([refresh(), refreshDirectory().catch(() => {})]);
 if (mode==='live') {
   await refreshStaff().catch(() => {});
   if (staff.account?.role==='marketing') await restoreMarketing().catch(() => {});
 }
}
async function restoreMarketing() {
 const [,activity]=await Promise.all([reloadStudio(),loadReport(today())]);
 report=week=activity;
}
function card(c){return `<a class="campaign-card" href="${pathFor('promotion',c.id)}"><img loading="lazy" src="${safe(img(c))}" alt=""><div><small>${safe(findPlace(c.store)?.name)} · ${sampleOffer(c)?'Demo offer':c.preview||previewDeployment?'Preview':safe(c.period)}</small><h3>${safe(c.title)}</h3><span>Until ${displayDate(c.end)}　↗</span></div></a>`;}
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
 const selectedPeriod = ['Weekly','Monthly'].includes(period) ? period : 'All';
 const labels = {all:'All categories',dine:'Dining',shop:'Shopping',entertain:'Lifestyle',services:'Services'};
 const selectedGroup = Object.hasOwn(labels, group) ? group : 'all';
 const rows=live().filter(c => (selectedPeriod==='All' || c.period===selectedPeriod) &&
   (selectedGroup==='all' || findPlace(c.store)?.group===selectedGroup));
 const featured = selectedPeriod==='All' && selectedGroup==='all' ? rows.find(c => c.featured) : null;
 const remaining = rows.filter(c => c !== featured);
 const filterLink = (href, label, selected) => link(href, label, 'pill', selected ? 'aria-current="true"' : '');
 const periods = ['All','Weekly','Monthly'].map(value =>
   filterLink(pathFor('promotions',value,selectedGroup),value,value===selectedPeriod));
 const categories = Object.entries(labels).map(([value,label]) =>
   filterLink(pathFor('promotions',selectedPeriod,value),label,value===selectedGroup));
 const filters = `<div class="offer-filters"><div class="offer-filter-group"><span class="offer-filter-label">Schedule</span><nav class="chips" aria-label="Promotion period">${periods.join('')}</nav></div><div class="offer-filter-group"><span class="offer-filter-label">Category</span><nav class="chips" aria-label="Store category">${categories.join('')}</nav></div></div>`;
 let results;
 if(rows.length){
   results = `${featured ? `<article class="offer-feature">
     <img src="${safe(img(featured))}" alt="" width="640" height="420">
     <div><p class="eyebrow">Featured offer · ${safe(findPlace(featured.store)?.name)}</p><h2>${safe(featured.title)}</h2>
     <p>${sampleOffer(featured) ? 'Demo offer · ' : featured.preview || previewDeployment ? 'Preview campaign · ' : ''}Until ${displayDate(featured.end)}</p>
     ${link(pathFor('promotion',featured.id),'View offer','pill primary')}</div></article>` : ''}
     ${remaining.length ? `<p class="offer-count">${remaining.length} ${featured ? 'more' : 'current'} ${remaining.length===1?'offer':'offers'}</p>
     <div class="campaign-grid offer-gallery">${remaining.map(card).join('')}</div>` : ''}`;
 }else{
   const message = mode==='loading'?'Loading promotions…':mode==='error'?'Promotions are temporarily unavailable.':'No current promotions in this selection.';
   const reset = mode!=='loading' && mode!=='error' && (selectedPeriod!=='All'||selectedGroup!=='all') ? pill('#/promotions','Clear filters') : '';
   results = `<div class="offer-empty" role="status"><p>${message}</p>${reset || (mode==='live' ? pill(pathFor('explore'),'Explore stores') : '')}</div>`;
 }
 return `<section class="offers-hero">
   <img src="${photos.entrance.url}" width="1000" height="569" alt="" fetchpriority="high">
   <div><p class="eyebrow">Mall at Newmarket</p><h1>Offers worth a visit</h1>
   <p>Browse offers from Newmarket retailers and save your favourites for your next trip.</p>
   ${link(pathFor('wander'),'Open My Visit','pill')}</div>
   </section>` + filters + results;
}
export function detail(id,state){
 const c=items.find(x=>x.id===id);if(!c)return heading(mode==='loading'?'Loading promotion…':'Promotion unavailable','')+pill('#/promotions','Browse current promotions');
 const store=findPlace(c.store),on=active(c);
 const source=visitSource(id);
 const point=wayfindingPoint(source?.point);
 const sharePath=source?placementPath({campaign:c.id,id:source.id}):'/p/'+c.id;
 const url=new URL(mode==='live'&&!sampleOffer(c)?sharePath:pathFor('promotion',id),location.href);
 const directions=point?pathFor('navigate','from',point.id,store.id):mapHref(store);
 return `<article class="campaign-detail"><img src="${safe(img(c))}" alt=""><div><small>${sampleOffer(c)?'Demo offer · ':c.preview||previewDeployment?'Preview campaign · ':''}${safe(store.name)} · ${safe(c.period)}</small><h1>${safe(c.title)}</h1><p>${on?'Valid':'Offer ended'} · ${displayDate(c.start)} – ${displayDate(c.end)}</p><p>${safe(c.terms)}</p><div class="detail-actions">${on?act(id,'bookmark',state.bookmarks.includes(id)?'Remove saved offer':'Save offer'):''}${pill(directions,'Find this store')}${pill(pathFor('support'),'Get help with this offer')}${act(store.id,'stop',state.wander.includes(store.id)?'Open My Visit':'Add store to My Visit')}${link('https://wa.me/?text='+encodeURIComponent(c.title+' · '+store.name+' · until '+displayDate(c.end)+' '+url),'Share on WhatsApp','pill','target="_blank" rel="noopener noreferrer"')}</div></div></article>` + (mode === 'live' && !sampleOffer(c) ? passPanel(c, on) : '');
}
export function saved(state){return '<h2>Saved offers</h2>'+ (state.bookmarks.length?state.bookmarks.map(id=>{const c=items.find(x=>x.id===id);return c?pill(pathFor('promotion',id),safe(c.title)+(active(c)?'':' · Ended')):act(id,'bookmark','Remove unavailable offer');}).join(' '):'<p>Save an offer and it’ll be here when you’re ready to shop.</p>');}
export function matches(q){const query=q?.toLowerCase().trim();return query?live().filter(c=>(c.title+' '+findPlace(c.store)?.name).toLowerCase().includes(query)).map(c=>pill(pathFor('promotion',c.id),safe(c.title))).join(' '):'';}
export function retailerSubmission(store) {
 if (mode==='loading' || mode==='error') return heading('Retailer submission',mode==='loading'?'Loading…':'Campaign service unavailable');
 if (staff.enabled && !staff.account) return studioPageHeading('Retailer submission','Sign in with the account issued for your store.') +
   staffLogin('retailer-login','Sign in');
 if (staff.enabled && (staff.account.role!=='retailer' || staff.account.store!==store)) {
   return studioPageHeading('Retailer submission','This account does not have access to this store.') + pill(studioPath(),'Open staff workspace');
 }
 return findPlace(store) ? campaignComposer(null,store) : studioPageHeading('Unknown store','Ask marketing for the submission link for your store.');
}
export function studio(tab, selected) {
 return studioHub({tab,selected,mode,admin:marketing(),previewDeployment,campaigns:inbox,week,report,
   chosenCampaign,reportSelection:tab==='reports'&&selected ? selected : undefined,
   latestPlacement,signPoint,issuedStaffKey,invitation});
}
export async function lockStudio() {
 await signOutAccount();
 admin='';
 inbox=[];
 metrics={};
 report=week=invitation=latestPlacement=issuedStaffKey=undefined;
 chosenCampaign=signPoint='';
}
async function api(body,login=admin,query='?studio=1'){
 const r=await fetch(body?'/api/campaigns':'/api/campaigns'+query,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(login?{Authorization:'Bearer '+login}:{})},...(body?{body:JSON.stringify(body),keepalive:body.action==='metric'}:{})});
 const data=await r.json().catch(()=>null);
 if(!r.ok||!data)throw Error(data?.error||'Campaign request failed');
 return data;
}
const loadReport = (end = report?.ends || today(), key = admin) => api(null,key,'?report=1&end='+encodeURIComponent(end));

export function downloadReport(selected) {
 if (!report) return;
 const rows = reportRows(inbox, report.placements, report.activity, selected || chosenCampaign);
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
async function reloadStudio() {
 const data=await api();
 inbox=data.items;
 metrics=data.metrics;
}
async function mutate(b) {
 if (mode==='live') {
   const result=await api(b);
   await refresh();
   if (marketing()) await reloadStudio();
   if (staff.account?.role==='marketing') await loadAdmin();
   return result;
 }
 if (mode!=='preview') throw Error('Campaign service unavailable');
 const { action, id, token, ...fields }=b;
 let campaign;
 if (action==='submit') {
   campaign={...fields,id:crypto.randomUUID(),status:'submitted',featured:false,preview:true};
   inbox.push(campaign);
 } else {
   campaign=inbox.find(c=>c.id===id);
   if (!campaign) throw Error('Campaign unavailable');
   if (action==='edit') {
     if (campaign.status!=='submitted') throw Error('Only campaigns awaiting review can be edited.');
     Object.assign(campaign,fields);
   } else if (action==='feature') {
     inbox.forEach(c=>c.featured=false);
     campaign.featured=true;
   } else campaign.status=action==='approve'?'approved':'withdrawn';
 }
 localStorage.setItem(draftKey,JSON.stringify(inbox));
 await refresh();
 return {id:campaign.id};
}
async function coverPhoto(file) {
 if (!file?.size) return '';
 if (file.size > 8000000) throw Error('Choose an image below 8 MB.');
 let image;
 try { image = await createImageBitmap(file); }
 catch { throw Error('Choose a JPG, PNG or WebP image that your browser can open.'); }
 try {
   const canvas = document.createElement('canvas');
   const scale = Math.min(1, 800 / Math.max(image.width, image.height));
   canvas.width = Math.max(1, Math.round(image.width * scale));
   canvas.height = Math.max(1, Math.round(image.height * scale));
   canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
   for (const quality of [.72, .58, .42]) {
     const jpeg = canvas.toDataURL('image/jpeg', quality);
     if (jpeg.startsWith('data:image/jpeg;base64,') && jpeg.length <= 300000) return jpeg;
   }
   throw Error('Choose a smaller image for this promotion.');
 } finally {
   image.close();
 }
}
export async function handleForm(form,route){
 const b=Object.fromEntries(new FormData(form));
 const name=form.dataset.studioForm || form.getAttribute('id');
 if(name==='directory-select') return {message:'Listing opened',to:studioPath('directory',b.id)};
 if(name==='directory-update'){
   const {record}=await studioRequest({...b,action:'directory'});
   await Promise.all([refreshDirectory(),loadAdmin()]);
   return record ? 'Directory update published' : '';
 }
 if(name==='staff-issue' || name==='staff-disable'){
   const issue=name==='staff-issue';
   const data=await studioRequest({...b,id:b.id.trim().toLowerCase(),action:issue?'issue':'disable'});
   staff.issued=issue?data:null;
   await loadAdmin();
   return issue?'Personal access code issued':'Account disabled';
 }
 if(name==='retailer-login' || (name==='studio-login' && staff.enabled)){
   await signInStaff(b.id,b.code);
   if(staff.account.role==='marketing') {
     await restoreMarketing();
     return name==='retailer-login'?{message:'Signed in',to:studioPath()}:'Signed in';
   }
   return 'Signed in';
 }
 if(name==='studio-login'){
   const [data,activity]=await Promise.all([api(null,b.key),loadReport(today(),b.key)]);
   inbox=data.items;metrics=data.metrics;admin=b.key;report=week=activity;
   return 'Promotion Hub opened';
 }
 if(name==='pass-settings'){
   await passRequest({ action:'settings', campaign:b.campaign, limit:Number(b.limit) }, admin);
   await reloadStudio();
   await refresh();
   if (staff.enabled) await loadAdmin();
   return 'Voucher limit saved';
 }
 if(name==='pass-staff-key'){
   const { staffKey }=await passRequest({ action:'staff-key', store:b.store }, admin);
   issuedStaffKey={ store:b.store, key:staffKey };
   return 'New staff key issued';
 }
 if(name==='studio-placement'){
   const {campaign,...fields}=b;
   const {placement}=await api({...fields,id:campaign,action:'placement'});
   latestPlacement=placement;
   if (report) report.placements.push(placement);
   if (week && week !== report) week.placements.push(placement);
   const message='Tracked link and QR code created';
   return route[2] && route[2]!==campaign ? {message,to:studioPath('links',campaign)} : message;
 }
 if(name==='studio-report'){
   report=await loadReport(b.end);
   chosenCampaign=b.campaign;
   if(report.ends===today())week=report;
   const message='Report updated';
   if (route[2] && route[2]!==b.campaign) return {message,to:b.campaign?studioPath('reports',b.campaign):studioPath('reports')};
   return message;
 }
 if(name==='studio-sign'){
   signPoint=wayfindingPoint(b.point)?.id||'';
   return 'Wayfinding QR code ready';
 }
 if (name==='invite') {
   const token=mode==='live'?(await api({action:'invite',store:b.store})).token:'preview';
   invitation={store:b.store,url:new URL(pathFor('submit-promotion',b.store,token),location.href).href};
   return 'Retailer link created';
 }
 if (b.end<b.start) throw Error('End date must be on or after start date');
 const photo=await coverPhoto(b.photo);
 const retailer=route[0]==='submit-promotion';
 const editing=route[0]==='studio'&&route[1]==='edit';
 const { photo:file, clearPhoto, ...fields }=b;
 const result=await mutate({...fields,store:retailer?route[1]:b.store,token:retailer?route[2]:undefined,
   ...(photo||clearPhoto||!editing?{photo}:{}),action:editing?'edit':'submit',...(editing?{id:route[2]}:{})});
 const message=editing?'Campaign changes saved':'Campaign submitted for review';
 if(retailer){form.reset();return message;}
 return {message,to:studioPath('campaigns',result.id)};
}
export async function moderate(id,action) {
 if(action==='demo') {
   const result=await mutate({action});
   return {message:'Demo campaign ready',to:studioPath('campaigns',result.id)};
 }
 await mutate({id,action});
 const messages={approve:'Campaign approved',withdraw:'Campaign withdrawn',feature:'Campaign featured'};
 return {message:messages[action] || 'Campaign updated'};
}

export async function refreshStudio() {
 await initialisePromotions();
 if (mode==='live' && marketing()) {
   const [,activity]=await Promise.all([reloadStudio(),loadReport(today())]);
   week=activity;
   if (report?.ends===activity.ends) report=activity;
 }
}

export const claimWeekendPass = id => claimFromPage(id, visitSource(id)?.id);
