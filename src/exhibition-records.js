import { today } from './campaigns.js';
import { courts } from './brochure-content.js';

const dayMs = 86400000;
export const courtFor = id => courts.find(court => court.id === id);
export const validExhibitionId = value => typeof value === 'string' &&
  /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/.test(value);
export const exhibitionStatuses = {
  received: 'Received', reviewing: 'Under review', quoted: 'Quoted', confirmed: 'Confirmed', declined: 'Declined',
};

function clean(value, max) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed.length <= max ? trimmed : '';
}

function calendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().startsWith(value) ? +date : NaN;
}

export function readExhibitionEnquiry(body, now = new Date()) {
  const start = calendarDate(body.start);
  const end = calendarDate(body.end);
  const length = (end - start) / dayMs + 1;
  const organisation = clean(body.organisation, 100);
  const contact = clean(body.contact, 80);
  const email = clean(body.email, 160);
  const description = clean(body.description, 700);
  const phone = clean(body.phone, 35);
  if (!validExhibitionId(body.id) || !courtFor(body.court) ||
      (body.alternate && (!courtFor(body.alternate) || body.alternate === body.court)) ||
      !Number.isInteger(length) || length < 1 || length > 60 || body.start < today(now) ||
      start - calendarDate(today(now)) > 366 * dayMs ||
      !organisation || !contact || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      (body.phone && !/^[\d\s()+.-]{7,35}$/.test(phone)) || !description || body.rules !== true) return null;
  return { id: body.id, court: body.court, alternate: body.alternate || '', start: body.start, end: body.end,
    length, organisation, contact, email, phone, description };
}

export function updateExhibition(current, body) {
  const status = Object.hasOwn(exhibitionStatuses, body.status) ? body.status : '';
  const approvedCourt = courtFor(body.approvedCourt)?.id;
  const quote = Number(body.quote);
  const title = clean(body.title, 100);
  const summary = clean(body.summary, 300);
  const contract = body.contract === true;
  const paid = body.paid === true;
  const published = body.published === true;
  if (!status || !approvedCourt || !Number.isInteger(quote) || quote < 0 || quote > 10000000 ||
      (['quoted', 'confirmed'].includes(status) && quote < 1) ||
      (status === 'confirmed' && !contract) ||
      (published && (status !== 'confirmed' || !paid || !title || !summary))) return null;
  return { ...current, status, approvedCourt, quote, contract, paid, title, summary, published };
}

export function publicExhibition(record) {
  const { id, approvedCourt: court, start, end, title, summary } = record;
  return { id, court, start, end, title, summary };
}
