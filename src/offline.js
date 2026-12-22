import { branchFields } from './branch-hours.js';
import { readDirectoryUpdate, centreId } from './directory-content.js';
const key = 'newmarket.public-directory.v1';
function publicRecords(records) {
  const result = {};
  for (const [id, record] of Object.entries(records)) {
    if (!record || !Array.isArray(record.hours) || ![3,4].includes(record.hours.length)) continue;
    const fields={weekday:record.hours[0],saturday:record.hours[1],sunday:record.hours[2]};
    if (record.hours.length===4) fields.holiday=record.hours[3];
    if (record.weekdays!==undefined) {
      if (!Array.isArray(record.weekdays) || record.weekdays.length!==5 || record.weekdays[0]!==fields.weekday) continue;
      for (let i=1;i<5;i++) fields[branchFields[i]]=record.weekdays[i];
    }
    if (record.exceptionHours!==undefined) {
      const entries=record.exceptionHours;
      if (!entries || typeof entries!=='object' || Array.isArray(entries)) continue;
      const dates=Object.entries(entries);
      if (dates.some(([date,hours])=>!/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof hours!=='string' || /[\r\n]/.test(hours))) continue;
      fields.exceptions=dates.map(([date,hours])=>date+' '+hours).join('\n');
    }
    const parsed = readDirectoryUpdate({id, name:record.name, phone:record.phone, unit:record.unit,
      description:record.description, ...fields});
    if (parsed && (id === centreId || parsed.name)) result[id] = parsed;
  }
  return result;
}
export function saveDirectorySnapshot(records, now = new Date()) {
  try { localStorage.setItem(key,JSON.stringify({records:publicRecords(records),fetchedAt:now.toISOString()})); } catch {}
}
export function loadDirectorySnapshot() {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    if (!value || !value.records || typeof value.records !== 'object' || Array.isArray(value.records) ||
        typeof value.fetchedAt !== 'string' || !Number.isFinite(Date.parse(value.fetchedAt))) return null;
    return {records:publicRecords(value.records), fetchedAt:value.fetchedAt};
  } catch { return null; }
}
export function directoryNotice(status) {
  if (!status.unavailable) return '';
  if (status.fetchedAt) {
    const date = new Intl.DateTimeFormat('en-ZA',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Johannesburg'}).format(new Date(status.fetchedAt));
    return `Directory offline. Latest saved update retrieved ${date} SAST. Details and hours may be out of date.`;
  }
  return 'Live directory information is unavailable. Store details and hours shown may be out of date.';
}
