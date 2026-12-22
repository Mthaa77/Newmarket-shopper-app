import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarFile, dateRange } from '../src/visit-dates.js';

test('exhibition calendar is inclusive, all-day, private and safe for calendar text',()=>{
  const event={id:'bc894efc-8306-4ddf-b28e-8ba4d73bc221',start:'2026-12-29',end:'2026-12-31',
    example:true,title:'Meet the makers, Pretoria & Alberton',summary:'Ceramics; rugs, homeware\nNotes: '+('é🌿'.repeat(45)),
    email:'not-for-public@example.com'};
  const data=calendarFile(event,{name:'Dis-Chem Court'},new Date('2026-12-01T10:05:00Z'));
  const lines=data.split('\r\n');
  for(const line of lines) assert.ok(Buffer.byteLength(line)<=75);
  const content=data.replace(/\r\n /g,'');
  assert.ok(content.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(content.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n'));
  assert.ok(content.includes('DTSTAMP:20261201T100500Z\r\n'));
  assert.ok(content.includes('DTSTART;VALUE=DATE:20261229\r\nDTEND;VALUE=DATE:20270101\r\n'));
  assert.ok(content.includes('SUMMARY:[Demo] Meet the makers\\, Pretoria & Alberton'));
  assert.ok(content.includes('Ceramics\\; rugs\\, homeware\\nNotes: '+('é🌿'.repeat(45))));
  assert.ok(!content.includes(event.email));
  assert.match(dateRange(event.start,event.end),/Dec/);
  assert.equal(dateRange('2026-12-31','2026-12-01'),'Dates to confirm');
  assert.throws(()=>calendarFile({...event,end:'2026-12-10'},{name:'Court'}));
});
