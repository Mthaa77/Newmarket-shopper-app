import { findPlace, places, tradingHours } from './data.js';

const original = new Map(places.map(place => [place.id, { ...place }]));
const originalHours = tradingHours.map(row => row.hours);
export const centreId = 'centre-hours';
const time = '(?:[01]\\d|2[0-3]):[0-5]\\d';
const hoursPattern = new RegExp(`^(${time})\\s*[-–]\\s*(${time})$`);

function parseHours(value, optional) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text && optional) return '';
  if (/^closed$/i.test(text)) return 'Closed';
  const match = hoursPattern.exec(text);
  return match && match[1] < match[2] ? match[1] + '–' + match[2] : null;
}

export const hoursFields = ['weekday', 'saturday', 'sunday'];
export function readDirectoryUpdate({ id, name, phone, unit, description, ...fields }) {
  if (id !== centreId && !original.has(id)) return null;
  const hours = hoursFields.map(field => parseHours(fields[field], id !== centreId));
  if (hours.includes(null)) return null;
  if (id === centreId) return { hours };
  const limits = { name: 100, phone: 80, unit: 35, description: 400 };
  const values = { name, phone, unit, description };
  if (Object.entries(limits).some(([key, max]) => typeof values[key] !== 'string' || values[key].trim().length > max) ||
      !name.trim() || !/^[\d\s()+/.-]*$/.test(phone)) return null;
  return { ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()])), hours };
}

export function applyDirectory(records) {
  for (const [id, baseline] of original) {
    const record = Object.hasOwn(records, id) ? records[id] : {};
    Object.assign(findPlace(id), { hours: undefined }, baseline, record, { referenceName: baseline.name, mapUnitChanged: record.unit !== undefined && record.unit !== baseline.unit });
  }
  tradingHours.forEach((row, index) => { row.hours = records[centreId]?.hours?.[index] ?? originalHours[index]; });
}
