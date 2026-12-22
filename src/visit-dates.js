// Store and exhibition dates are calendar days in South Africa, including the end date.
const sast = 'Africa/Johannesburg';
const medium=new Intl.DateTimeFormat('en-ZA',{day:'numeric',month:'short',year:'numeric',timeZone:sast});
const toDate=value=>new Date(value+'T12:00:00Z');
export function dateRange(start,end) {
  const from=toDate(start),through=toDate(end);
  if (!Number.isFinite(+from)||!Number.isFinite(+through)||through<from) return 'Dates to confirm';
  if (start===end) return medium.format(from);
  return medium.formatRange?.(from,through) || medium.format(from)+' – '+medium.format(through);
}

const text=value=>String(value).replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[;,]/g,'\\$&');

// RFC 5545 lines are folded at 75 octets without splitting UTF-8 characters.
function fold(line) {
  const bytes=new TextEncoder();
  let length=0,out='';
  for(const char of line) {
    const size=bytes.encode(char).length;
    if (length+size>75) {out+='\r\n ';length=1;}
    out+=char;
    length+=size;
  }
  return out;
}

export function calendarFile(event,court,now=new Date()) {
  const start=toDate(event.start);
  const end=toDate(event.end);
  if (!Number.isFinite(+start)||!Number.isFinite(+end)||end<start) throw Error('Dates unavailable');
  // All-day calendar events end at the beginning of the following day.
  end.setUTCDate(end.getUTCDate()+1);
  const stamp=date=>date.toISOString().slice(0,10).replaceAll('-','');
  return [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Mall at Newmarket//Visits//EN','CALSCALE:GREGORIAN',
    'BEGIN:VEVENT','UID:'+text(event.id)+'@newmarket.local',
    'DTSTAMP:'+now.toISOString().replace(/[-:]/g,'').split('.')[0]+'Z',
    'DTSTART;VALUE=DATE:'+stamp(start),'DTEND;VALUE=DATE:'+stamp(end),
    'SUMMARY:'+text((event.example?'[Demo] ':'')+event.title),
    'LOCATION:'+text(court.name+', Mall at Newmarket, Alberton'),
    'DESCRIPTION:'+text(event.summary+(event.example?'\nSample event only. No booking has been made.':'')),
    'TRANSP:TRANSPARENT','END:VEVENT','END:VCALENDAR','',
  ].map(fold).join('\r\n');
}
