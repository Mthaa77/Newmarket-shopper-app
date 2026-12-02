import { covers, today } from '../src/campaigns.js';
import { findPlace } from '../src/data.js';

const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

export function readCampaignForm(body) {
  if (!findPlace(body.store) || !validDate(body.start) || !validDate(body.end) ||
      body.start > body.end || !['Weekly','Monthly'].includes(body.period) ||
      !covers.includes(body.cover) || typeof body.title !== 'string' ||
      !body.title.trim() || body.title.length > 100 || typeof body.terms !== 'string' ||
      !body.terms.trim() || body.terms.length > 1200) {
    return { error:'Check the store, headline, terms and campaign dates.' };
  }
  if (body.photo && (typeof body.photo !== 'string' || body.photo.length > 300000 ||
      !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(body.photo))) {
    return { error:'Please choose a smaller cover photo.' };
  }
  return { fields:{
    store:body.store, title:body.title.trim(), terms:body.terms.trim(), start:body.start,
    end:body.end, period:body.period, cover:body.cover,
    ...(body.photo !== undefined ? {photo:body.photo || ''} : {}),
  } };
}

export async function seedDemoCampaign({ redis, key }) {
  const id = '2ec40b92-d9ab-4828-a394-9f78b3d60d05';
  const now = new Date();
  const end = new Date(now.getTime() + 6 * 86400000);
  const demo = {
    id, store:'checkers-hyper', title:'Demo · Newmarket Weekend Pass',
    terms:'For preview testing only. This campaign does not offer a discount or reward at the store.',
    start:today(now), end:today(end), period:'Weekly', cover:'groceries', photo:'',
    status:'approved', passLimit:20, featured:false, demo:true, preview:true,
  };
  await redis('HSETNX',key,id,JSON.stringify(demo));
  return id;
}
