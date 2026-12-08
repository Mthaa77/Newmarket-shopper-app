import { readDirectoryUpdate, centreId } from './directory-content.js';
const key = 'newmarket.public-directory.v1';
function publicRecords(records) {
  const result = {};
  for (const [id, record] of Object.entries(records)) {
    if (!record || typeof record !== 'object' || !Array.isArray(record.hours) || record.hours.length !== 3) continue;
    const parsed = readDirectoryUpdate({id, name:record.name, phone:record.phone, unit:record.unit,
      description:record.description, weekday:record.hours[0], saturday:record.hours[1], sunday:record.hours[2]});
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
    return `Directory offline. Latest saved update retrieved ${date} SAST; displayed details and hours may be out of date.`;
  }
  return 'Live directory information is unavailable. Store details and hours shown may be out of date.';
}
