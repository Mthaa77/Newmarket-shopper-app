import { staff, concealCode, refreshDirectory, studioRequest } from './studio-admin.js';
import { clearPrivateData, syncWorkspace, refresh, present, flushInteractions } from './promotions.js';
import { updateCampaignPreview } from './studio-hub.js';
import { today } from './campaigns.js';

const staffRoute = () => /^#\/(studio|submit-promotion|redeem-pass)(\/|$)/.test(location.hash);
const offerRoute = () => /^#\/(promotion|promotions|offers|offer|wander)(\/|$)/.test(location.hash);
const stamp = () => [staff.account?.id,staff.expiresAt].join(':');

export function formNotice(form,message) {
  let notice=form.querySelector('[data-form-error]');
  if (!notice) {
    notice=document.createElement('p');
    notice.setAttribute('role','alert');
    notice.dataset.formError='';
    form.append(notice);
  }
  notice.textContent=message;
  notice.hidden=false;
  notice.tabIndex=-1;
  notice.focus();
}

export function connectHub(root,{render,openPath,toast}) {
  // Share invalidations only. Credentials and private workspace data never
  // enter web storage or a cross-tab message.
  let channel;
  try {channel=new BroadcastChannel('newmarket-hub-v1');} catch {}
  const refreshPage=()=>render({preserveGallery:location.hash==='#/home'});
  function lock(message) {
    clearPrivateData();
    if (staffRoute()) {
      render({focus:'main'});
      toast(message);
    }
  }

  let checking=false;
  async function checkSession() {
    if (!staff.enabled || checking || !navigator.onLine || !staffRoute()) return;
    checking=true;
    const before=stamp();
    try {
      const data=await studioRequest(null,'?session=1');
      if (before!==stamp() || before===[data.account?.id,data.expiresAt].join(':')) return;
      lock('Your staff session changed. Checking access…');
      if (data.account) {
        await syncWorkspace();
        if (staffRoute()) refreshPage();
      } else toast('Your session ended. Sign in again.');
    } catch {
      if (before===stamp() && staff.account) lock('Cannot verify your session. Reconnect to continue.');
    } finally {checking=false;}
  }

  // Only refresh read-only dashboard data on arrival. Do not replace a typed
  // listing proposal, feedback or a campaign draft while it is being edited.
  async function dashboard() {
    if (!staff.enabled || !navigator.onLine || location.hash!=='#/studio') return;
    if (!staff.account) { if (staff.connected) await checkSession(); return; }
    const main=root.querySelector('.hub-main');
    const before=stamp();
    if (!main || main.querySelector('[aria-busy]')) return;
    try {
      await flushInteractions();
      if (!main.isConnected || before!==stamp()) return;
      // An in-flight switch/sign-out supersedes this read. Its replacement
      // session may still be loading, so an empty cache is not a logout.
      const applied=await syncWorkspace();
      if (!applied || !staffRoute() || !main.isConnected) return;
      if (!staff.account) return lock('Your session ended. Sign in again.');
      if (before===stamp() && (main.querySelector('form :focus, [aria-busy], details[open]') ||
          main.querySelector('#listing-proposal textarea')?.value.trim())) return;
      // Read the current selection after the network call. The user can
      // change metrics while this dashboard request is still in flight.
      const previousChart=main.querySelector('[data-series]');
      const metric=previousChart?.value;
      const chartFocused=previousChart===document.activeElement;
      const focus=main===document.activeElement;
      render({focus:focus?'main':''});
      const chart=root.querySelector('[data-series]');
      if (metric && chart) {
        chart.value=metric;
        if (chartFocused) chart.focus({preventScroll:true});
        chart.dispatchEvent(new Event('change',{bubbles:true}));
      }
    } catch {
      if (main.isConnected && before===stamp()) toast('Using the last report. Refresh to retry.');
    }
  }
  window.addEventListener('hub-arrived',dashboard);
  window.addEventListener('staff-expired',()=>lock('Your session ended. Sign in again.'));
  window.addEventListener('staff-check',checkSession);
  window.addEventListener('offline',()=>{
    if (staff.enabled && staff.account) lock('Staff tools require a connection.');
  });
  window.addEventListener('pageshow',e=>{if(e.persisted) checkSession();});
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) concealCode();
    else if (location.hash==='#/studio' && staff.account) dashboard();
    else if (staffRoute()) checkSession();
    else if (offerRoute() && staff.enabled && navigator.onLine) refreshOffers();
  });
  // Prevent stale role-specific controls on another tab or a restored page.
  window.addEventListener('staff-changed',()=>channel?.postMessage('staff'));
  window.addEventListener('directory-changed',()=>channel?.postMessage('directory'));
  window.addEventListener('offers-changed',()=>channel?.postMessage('offers'));
  channel?.addEventListener('message',async ({data})=>{
    if (data==='staff') {
      clearPrivateData();
      if(staffRoute()) {
        render();
        await checkSession();
      }
    } else if (data==='offers' && offerRoute()) await refreshOffers();
    else if (data==='directory' && !staffRoute() && navigator.onLine) {
      const page=location.href;
      await refreshDirectory();
      if (page===location.href && /^#\/(home|place|directory|promotions?|offers?)(\/|$)/.test(location.hash)
          && !root.querySelector('form :focus,input:focus,dialog[open],.photo-gallery :focus')) refreshPage();
    }
  });
  async function refreshOffers() {
    const page=location.href;
    const main=root.querySelector('#main');
    await refresh();
    if (page===location.href && main?.isConnected && !root.querySelector('form :focus,input:focus,dialog[open]')) refreshPage();
  }
  window.setInterval(()=>{
    if (!document.hidden && staff.account && staffRoute()) checkSession();
  },60000);
  root.addEventListener('change',event=>{
    const field=event.target;
    if (field.matches('[data-series]')) {
      for (const graph of root.querySelectorAll('[data-graph]')) graph.hidden=graph.dataset.graph!==field.value;
    }
    if (field.matches('#staff-issue [name=role]')) {
      const store=field.form.elements.store;
      store.required=field.value==='retailer';
      store.disabled=!store.required;
      store.closest('label').hidden=store.disabled;
    }
  });
  root.addEventListener('click', async event=>{
    const control=event.target.closest('button[data-action]');
    if (!control) return;
    const action=control.dataset.action;
    if (action==='reveal-code') {
      const field=control.form.elements.code;
      const revealing=field.type==='password';
      field.type=revealing?'text':'password';
      control.textContent=revealing?'Hide':'Show';
      control.setAttribute('aria-label',revealing?'Hide access code':'Show access code');
      control.setAttribute('aria-pressed',String(revealing));
    }
    if (action==='show-issued') {
      const input=control.closest('[data-issued-code]').querySelector('input');
      input.type=input.type==='password'?'text':'password';
      control.textContent=input.type==='text'?'Hide':'Show';
    }
    if (action==='hide-issued') {
      concealCode();
      root.querySelector('#staff-issue input')?.focus();
    }
    if (action==='copy-pass') {
      const code=control.closest('.pass-voucher')?.querySelector('.pass-code')?.textContent;
      if (!code) return;
      try { await navigator.clipboard.writeText(code); toast('Pass code copied'); }
      catch { toast('Select the code above to copy it.'); }
    }
    if (action==='open-demo-till') {
      if (!staff.account?.presenter) return;
      control.disabled=true;
      try {
        if (staff.account.role!=='retailer') await present('retailer');
        if (control.isConnected && staff.account.role==='retailer') openPath('#/redeem-pass/'+staff.account.store,{demoCampaign:control.dataset.campaign});
      } catch (error) {toast(error.message);}
      finally {control.disabled=false;}
    }
    if (action==='switch-role') {
      control.disabled=true;
      control.setAttribute('aria-busy','true');
      try {
        await present(control.dataset.role);
        if (control.isConnected) {
          const target=control.hasAttribute('data-results')?'#/studio/live':'#/studio';
          if(location.hash===target)render({scroll:0,focus:'main'});
          else openPath(target);
          if (!control.hasAttribute('data-results')) toast(staff.account.role==='marketing'?'Marketing workspace opened':'Retailer workspace opened');
        }
      } catch (error) {toast(error.message);}
      finally {control.disabled=false;control.removeAttribute('aria-busy');}
    }
    if (action==='offer-template') {
      const form=root.querySelector('#campaign-submit');
      if (!form) return;
      const kind=control.dataset.kind;
      const values=kind==='coffee' ? ['A coffee break for two','coffee'] : ['Lunch with a friend','dining'];
      const fields=form.elements;
      fields.title.value=values[0];
      fields.cover.value=values[1];
      fields.terms.value='Presentation example only. Show this offer at the Newmarket branch during trading hours. No real discount or reward is available.';
      fields.start.value=today();
      fields.end.value=today(new Date(Date.now()+6*86400000));
      fields.period.value='Weekly';
      if (!fields.store.disabled) fields.store.value='mugg-and-bean';
      updateCampaignPreview(form);
      fields.title.focus();
    }
    if (action==='sync-offers') {
      control.disabled=true;
      control.setAttribute('aria-busy','true');
      try {await refreshOffers();}
      finally {control.disabled=false;control.removeAttribute('aria-busy');}
    }
  });
}
