// Monday is the regular weekday in legacy directory records. A branch can
// specify individual days without changing the centre or older store records.
export const branchFields=['weekday','tuesday','wednesday','thursday','friday','saturday','sunday','holiday'];
export const branchDays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday','Public holidays'];

export function branchHours(place) {
  const [weekday='',sat='',sun='',holiday='']=place?.hours || [];
  const workdays=place?.weekdays?.length===5 ? place.weekdays : Array(5).fill(weekday);
  return [...workdays,sat,sun,holiday];
}

export function hasBranchHours(place) {
  return Boolean(place?.hours?.some(Boolean) || place?.weekdays?.some(Boolean));
}

export function storeHoursForDate(place, dateKey, holiday) {
  if (place?.exceptionHours?.[dateKey]) return place.exceptionHours[dateKey];
  if (!place?.hours) return '';
  // The input is a Johannesburg calendar date. Never use the device's day.
  if (holiday) return place.hours[3] || '';
  const index=(new Date(dateKey+'T12:00:00Z').getUTCDay()+6)%7;
  return index<5 ? place.weekdays?.[index] ?? place.hours[0] : place.hours[index-4];
}

export function groupedHours(place, short=false) {
  const days=branchHours(place);
  const label=i=>short?branchDays[i].slice(0,3):branchDays[i];
  const rows=[];
  for (let start=0;start<7;) {
    let end=start;
    while(end<6 && days[end+1]===days[start]) end++;
    rows.push({days:label(start)+(end>start?'–'+label(end):''),hours:days[start]||'Confirm with store'});
    start=end+1;
  }
  if (!short || days[7]) rows.push({days:'Public holidays',hours:days[7]||'Confirm with store'});
  return rows;
}
