import { branchFields } from './branch-hours.js';
import { findPlace, places, centreExceptions, tradingHours } from './data.js';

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

function parseExceptions(value) {
  if (typeof value !== 'string' || value.length > 1000) return null;
  const lines = value.trim().split(/\r?\n/).filter(line => line.trim());
  if (lines.length > 24) return null;
  const entries = new Map();
  for (const line of lines) {
    const [, date, input] = /^(\d{4}-\d{2}-\d{2})\s+(.+)$/.exec(line.trim()) || [];
    const parsed = new Date(date + 'T12:00:00Z');
    const hours = parseHours(input, false);
    if (!Number.isFinite(+parsed) || !parsed.toISOString().startsWith(date) || !hours || entries.has(date)) return null;
    entries.set(date, hours);
  }
  return Object.fromEntries(entries);
}

export const hoursFields = ['weekday', 'saturday', 'sunday', 'holiday'];
export function readDirectoryUpdate({ id, name, phone, unit, description, ...fields }) {
  if (id !== centreId && !original.has(id)) return null;
  const suppliedFields = Object.hasOwn(fields, 'holiday') ? hoursFields : hoursFields.slice(0, 3);
  const hours = suppliedFields.map(field => parseHours(fields[field], id !== centreId));
  if (hours.includes(null)) return null;
  const exceptionHours = Object.hasOwn(fields, 'exceptions') ? parseExceptions(fields.exceptions) : undefined;
  if (exceptionHours === null) return null;
  const schedule = { hours, ...(exceptionHours ? { exceptionHours } : {}) };
  if (id === centreId) return schedule;
  // The Monday field retains its old name for existing integrations.
  // An explicitly blank day is unconfirmed, never an invitation to guess.
  if (branchFields.slice(1,5).some(day=>Object.hasOwn(fields,day))) {
    const weekdays=branchFields.slice(0,5).map(day=>Object.hasOwn(fields,day)?parseHours(fields[day],true):hours[0]);
    if (weekdays.includes(null)) return null;
    if (weekdays.some(value=>value!==hours[0])) schedule.weekdays=weekdays;
  }
  const limits = { name: 100, phone: 80, unit: 35, description: 400 };
  const values = { name, phone, unit, description };
  if (Object.entries(limits).some(([key, max]) => typeof values[key] !== 'string' || values[key].trim().length > max) ||
      !name.trim() || !/^[\d\s()+/.-]*$/.test(phone)) return null;
  return { ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()])), ...schedule };
}

export function applyDirectory(records) {
  for (const [id, baseline] of original) {
    const record = Object.hasOwn(records, id) ? records[id] : {};
    Object.assign(findPlace(id), { hours:undefined, weekdays:undefined, exceptionHours:undefined,
      branchSource:undefined, reviewedOn:undefined, revision:undefined, checkedAt:undefined }, baseline, record, { referenceName: baseline.name, mapUnitChanged: record.unit !== undefined && record.unit !== baseline.unit });
  }
  const centreHours = records[centreId]?.hours;
  for (const date of Object.keys(centreExceptions)) delete centreExceptions[date];
  Object.assign(centreExceptions, records[centreId]?.exceptionHours);
  tradingHours.forEach((row, index) => {
    row.hours = centreHours?.[index] ?? (index === 3 ? centreHours?.[2] : undefined) ?? originalHours[index];
  });
}
