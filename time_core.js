/* Clock helpers with no page in them, so plain node can test them (tools/time.test.mjs).
   Every time on Atlas is the city's own clock: a visitor's phone may be set to another zone (critic M1),
   and hours that run past midnight or all day must read right at any hour (critic M7). */
(function(){
'use strict';
const DAYN=['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];
const DAYS=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

/* The city's own weekday (0 = Monday) and minute of the day, read part by part so every browser agrees. */
function cityNow(tz,at){
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:tz,weekday:'long',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(at||new Date());
  const get=t=>(parts.find(x=>x.type===t)||{}).value||'';
  const h=(+get('hour'))%24,mi=+get('minute')||0;return {wd:DAYN.indexOf(get('weekday').toLowerCase()),min:h*60+mi,h};
}
const clock=min=>{const h=Math.floor(min/60)%24,mm=min%60;return `${h%12||12}${mm?':'+String(mm).padStart(2,'0'):''} ${h<12?'AM':'PM'}`;};
/* A closing time as people say it: 00:00 is "midnight", never "12 AM". */
const closeClock=min=>((min%1440)+1440)%1440===0?'midnight':clock(((min%1440)+1440)%1440);

/* "8 AM–2 PM", "11:30 AM–2:30 PM, 5–10 PM", "Open 24 hours", "Closed" into rows: [weekday (0 = Monday), opens, closes]
   in minutes, a close past midnight counted on from 1440. A text it cannot read is left out. */
function hoursOf(list){
  const out=[],mins=(h,mm,ap)=>(+h%12+(/p/i.test(ap)?12:0))*60+(+mm||0);
  for(const x of list||[]){
    const wd=DAYN.indexOf(String(x.day||'').toLowerCase()),t=String(x.text||'').replace(/[   ]/g,' ').trim();if(wd<0)continue;
    if(/open 24 hours/i.test(t)){out.push([wd,0,1440]);continue;}
    for(const part of t.split(/\s*,\s*/)){
      const a=/^(\d{1,2})(?::(\d{2}))?\s*([AP]M)?\s*[–—-]\s*(\d{1,2})(?::(\d{2}))?\s*([AP]M)$/i.exec(part);if(!a)continue;
      let o=mins(a[1],a[2],a[3]||a[6]);const c=mins(a[4],a[5],a[6]);
      if(!a[3]&&o>c&&o>=720)o-=720; // "11–2 PM" opens at 11 AM
      out.push([wd,o,c<=o?c+1440:c]);
    }
  }
  return out;
}

/* The week's rows as one timeline counted from today's midnight (yesterday is negative), with touching
   or overlapping spans joined: "Open 24 hours" every day becomes one long span, and a bar open until 2 AM
   counts as open at 1 AM on the next day's clock. */
function spans(rows,wd){
  const out=[];
  for(const r of rows||[]){const close=r[2]<=r[1]?r[2]+1440:r[2];
    for(let d=-1;d<=7;d++)if((wd+d+7)%7===r[0])out.push([d*1440+r[1],d*1440+close]);}
  out.sort((a,b)=>a[0]-b[0]);
  const joined=[];for(const s of out){const last=joined[joined.length-1];if(last&&s[0]<=last[1])last[1]=Math.max(last[1],s[1]);else joined.push(s.slice());}
  return joined;
}
/* Open or closed at `now` ({wd, min} on the city's clock), and the next change, in words. Null without hours. */
function openState(rows,now){
  if(!rows||!rows.length)return null;
  const t=now.min,all=spans(rows,now.wd),on=all.find(s=>s[0]<=t&&t<s[1]);
  if(on){
    if(on[1]-on[0]>=7*1440)return {open:true,allDay:true,text:'Open 24 hours'};
    if(on[0]<=0&&on[1]>=1440&&on[1]-t>1440)return {open:true,allDay:true,text:'Open 24 hours today'};
    // a close more than a day away names its day: "closes midnight Saturday", "closes 2 AM Sunday"
    if(on[1]-t>1440){const day=Math.floor((on[1]%1440===0?on[1]-1:on[1])/1440);return {open:true,text:`Open now · closes ${closeClock(on[1])} ${DAYS[(now.wd+day)%7]}`};}
    return {open:true,text:`Open now · closes ${closeClock(on[1])}`};
  }
  const next=all.find(s=>s[0]>t);
  if(!next)return {open:false,text:'Closed now'};
  const day=Math.floor(next[0]/1440),at=clock(next[0]-day*1440);
  return {open:false,text:day===0?`Closed now · opens ${at}`:day===1?`Closed now · opens ${at} tomorrow`:`Closed now · opens ${DAYS[(now.wd+day)%7]} ${at}`};
}

/* NAVI 1.0's own status for a place ("open_now", "closes_local" as HH:MM, "hours_today" as the place lists them). */
function apiStatus(r){
  if(!r||r.open_now==null)return null;
  if(r.open_now===false)return {open:false,text:`Closed now${r.hours_today?` · today ${r.hours_today}`:''}`};
  if(/open 24 hours/i.test(r.hours_today||''))return {open:true,allDay:true,text:'Open 24 hours today'};
  const a=/^(\d{1,2}):(\d{2})/.exec(r.closes_local||'');
  return {open:true,text:a?`Open now · closes ${closeClock((+a[1]%24)*60+(+a[2]))}`:'Open now'};
}

/* A stop's next departures in the city's own clock, with a countdown from `nowMs`. */
function departures(o,horizon,tz,nowMs){
  if(o.departures_status==='unavailable')return 'Times for this stop are unavailable right now';
  if(o.departures_status==='none_in_period'||!(o.departures||[]).length)return `No departures in the next ${horizon||18} hours`;
  const now=nowMs==null?Date.now():nowMs,fmt=d=>d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:tz});
  return o.departures.slice(0,3).map((x,i)=>{const at=new Date(x.at),m=Math.round((at-now)/60000);
    return i?fmt(at):m<=0?`${fmt(at)} (now)`:m<60?`${fmt(at)} (in ${m} min)`:fmt(at);}).join(', ');
}

/* The moment a time on a poster stands for: the server gives an event's start as the city's own clock reads, with no zone
   ("2026-12-26T19:30:00"). In ms, or NaN for a time it cannot read. The zone's distance from UTC is read twice, so a day the clocks
   change on comes out right too. */
const ZONE_FMT={};
function zoneOff(ms,tz){
  const f=ZONE_FMT[tz]||(ZONE_FMT[tz]=new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'}));
  const v={};for(const x of f.formatToParts(new Date(ms)))v[x.type]=+x.value;
  return Date.UTC(v.year,v.month-1,v.day,v.hour%24,v.minute,v.second)-ms;
}
function instantOf(local,tz){
  const a=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(local||'');if(!a)return NaN;
  const wall=Date.UTC(+a[1],a[2]-1,+a[3],+a[4],+a[5],+(a[6]||0));
  return wall-zoneOff(wall-zoneOff(wall,tz),tz);
}

window.NAVI_TIME={DAYN,cityNow,clock,closeClock,hoursOf,spans,openState,apiStatus,departures,instantOf};
})();
