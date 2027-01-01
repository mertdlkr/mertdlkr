const $=id=>document.getElementById(id);
function domSVG(parent,tag,attrs){
  const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
  parent.appendChild(e);return e;
}
let live=snapshot.weather, mode=0,lastScene='',lastRefresh=0;
// The API returns local wall times without an offset.
const weatherAge=(time,current)=>Date.parse(time)-Date.parse(current.time+time.slice(19));
const niceTime=s=>s?.slice(11,16)||'';
function clock(){
  const time=istanbulTime(),h=+time.slice(11,13),m=+time.slice(14,16),s=+time.slice(17,19);
  for (const [id,angle] of [['hours',(h%12+m/60+s/3600)*30],['minutes',(m+s/60)*6],['seconds',s*6]])$(id).setAttribute('transform','rotate('+angle+')');
  $('tz').dateTime=time;
  $('tz').textContent=time.slice(11,19);
}
function weather(){
  const time=istanbulTime(),date=time.slice(0,10),daily=live.daily,c=live.current;
  const index=Math.max(0,daily.time.indexOf(date)),rise=niceTime(daily.sunrise[index]),set=niceTime(daily.sunset[index]);
  const minute=niceTime(time),day=mode===0?minute>=rise&&minute<set:mode===1||mode===4;
  const sky=conditions(c,mode);
  const {label}=sky;
  const age=weatherAge(time,c)/60000;
  $('skyLabel').textContent=mode===0?'· '+Number(c.temperature_2m).toLocaleString('tr-TR')+' °C · '+label+(age>50?' · son veri':''):'· '+label+' · Örnek';
  $('source').textContent='Open-Meteo · '+niceTime(c.time)+'   ↑ '+rise+'   ↓ '+set;
  const key=[day,c.weather_code,c.cloud_cover,mode].join('/');
  if(key===lastScene)return;
  lastScene=key;
  document.querySelector('figure').classList.toggle('sun',day);
  const [top,bottom]=skyColors(day);
  $('room').style.setProperty('--skyTop',top);
  $('room').style.setProperty('--skyBottom',bottom);
  $('weather').innerHTML=outside(day,sky);
}
for(const [i,b] of [...document.querySelectorAll('.buttons button')].entries()){
  b.onclick=()=>{mode=i;document.querySelectorAll('.buttons button').forEach((e,j)=>e.setAttribute('aria-pressed',String(i===j)));weather()};
}
const colors=['#222b36','#0e4429','#006d32','#26a641','#39d353'];
let data,selection='',stamp='',compact=false;
const grid=$('heatmap');
function scrub(e){
 if(!e.isPrimary||!e.buttons||e.pointerType==='mouse')return;
 const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(grid.getScreenCTM().inverse());
 const col=Math.floor((pt.x-(compact?0:34))/12);
 const row=Math.floor((pt.y-(compact?25:19))/12);
 const n=col*7+row-new Date(data.start+'T00:00:00Z').getUTCDay();
 if(row>=0&&row<7&&n>=0&&n<365)grid.querySelectorAll('rect')[n].dispatchEvent(new Event('click'))
}
grid.addEventListener('pointerdown',scrub);
grid.addEventListener('pointermove',scrub);
let showShared=false;
const dayLabel=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const sum=values=>values.reduce((total,n)=>total+n,0);
$('switchView').onclick=()=>{showShared=!showShared;buildGrid()};
function buildGrid(){
 const commits=data.kind==='commits'&&!showShared;
 const days=commits?data.counts:data.shared;
 $('total').textContent=sum(days).toLocaleString('en-US');
 $('calendarTitle').textContent=commits?'commits in the last 365 days':'contributions in the last 365 days';
 $('calendarKind').textContent=commits?'Public & private · Accessible default branches':'GitHub activity · Includes shared private contributions';
 $('calendarRange').textContent=dayLabel.format(Date.parse(data.start))+' – '+dayLabel.format(Date.parse(data.end));
 $('switchView').hidden=data.kind!=='commits';
 $('switchView').textContent=commits?'All contributions ⇄':'Commits ⇄';
 $('heatmap').setAttribute('aria-label',commits?'Daily commits':'Daily GitHub contributions');
 const el=$('heatmap');el.replaceChildren();
 compact=el.getBoundingClientRect().width<480;
 const epoch=Date.parse(data.start+'T00:00:00Z'),offset=new Date(epoch).getUTCDay(),width=Math.ceil((offset+days.length)/7)*12;
 const pad=compact?0:34,top=compact?25:19;
 el.setAttribute('viewBox','0 0 '+(width+pad)+' '+(top+85));
 const text=(x,y,s)=>{const a=domSVG(el,'text',{x,y,fill:'#b5c8e2','font-size':compact?20:12});a.textContent=s};
 if(!compact)['Mon','Wed','Fri'].forEach((s,i)=>text(0,top+20+24*i,s));
 let last=-100,picked=null;
 days.forEach((count,i)=>{
   const d=new Date(epoch+86400000*i),x=pad+Math.floor((offset+i)/7)*12,y=top+d.getUTCDay()*12;
   if((d.getUTCDate()===1||i===0)&&x-last>(compact?68:37)&&x<pad+width-22){
    text(x,compact?17:12,d.toLocaleDateString('en-US',{month:'short',timeZone:'UTC'}));last=x
   }
   const unit=commits?'commit':'contribution';
   const label=dayLabel.format(d)+' · '+count+' '+unit+(count===1?'':'s');
   const index=count===0?0:count<6?1:count<16?2:count<35?3:4;
   const r=domSVG(el,'rect',{x,y,width:10,height:10,fill:colors[index],'aria-label':label,role:'button',tabindex:-1});
   const key=d.toISOString().slice(0,10);
   function pick(){if(picked){picked.classList.remove('chosen');picked.tabIndex=-1}picked=r;selection=key;r.classList.add('chosen');r.tabIndex=0;$('selected').textContent=label}
   r.addEventListener('pointerenter',pick);r.addEventListener('click',pick);r.addEventListener('focus',pick);
   r.onkeydown=e=>{const dx={ArrowLeft:-7,ArrowRight:7,ArrowUp:-1,ArrowDown:1}[e.key];if(dx){e.preventDefault();el.querySelectorAll('rect')[i+dx]?.focus()}};
   if(key===selection||(!picked&&i===days.length-1))pick();
 });
}
let recent=new URLSearchParams(location.search).get('period')==='365';
$('allTime').onclick=()=>{recent=false;renderActivity()};
$('lastYear').onclick=()=>{recent=true;renderActivity()};
function renderActivity(){
 $('allTime').setAttribute('aria-pressed',String(!recent));
 $('lastYear').setAttribute('aria-pressed',String(recent));
 const includesPrivate=data.ownedRepos>data.publicRepos;
 const commits=recent&&data.kind==='commits';
 const contributions=recent?sum(data.shared):data.contributions;
 const active=recent?data.shared.filter(n=>n>0).length:data.active;
 $('contributions').textContent=contributions.toLocaleString('en-US');
 $('active').textContent=active.toLocaleString('en-US');
 $('thirdValue').textContent=(commits?data.total:data.ownedRepos).toLocaleString('en-US');
 $('thirdLabel').textContent=commits?'commits':includesPrivate?'owned repos':'public repos';
 $('thirdValue').parentElement.title=commits?'Commits on accessible default branches':'Current repositories owned by mertdlkr, excluding forks';
 $('coverage').textContent=includesPrivate?'Public & private':'Public & shared activity';
 $('frequency').textContent=recent?'Weekly':'Yearly';
 $('history').replaceChildren();
 $('history').classList.toggle('weekly',recent);
 $('history').setAttribute('aria-label',recent?'Contributions by week':'Contributions by year');
 if(recent)renderWeeks();else renderYears();
}
function renderWeeks(){
 // Follow the heatmap's Sunday columns, counting only days inside the window.
 const start=Date.parse(data.start),offset=new Date(start).getUTCDay();
 const weeks=[];
 for(let from=0;from<data.shared.length;){
  const to=Math.min(data.shared.length,from+7-(from+offset)%7);
  weeks.push({from,to,count:sum(data.shared.slice(from,to))});
  from=to;
 }
 const bars=document.createElement('div'),range=document.createElement('div');
 bars.className='weeks';range.className='week-range';
 const max=Math.max(1,...weeks.map(w=>w.count));
 const dateAt=i=>dayLabel.format(start+i*86400000);
 for(const {from,to,count} of weeks){
  const bar=document.createElement('i');
  bar.style.height=(count?Math.max(2,count*100/max):0)+'%';
  bar.title=dateAt(from)+' – '+dateAt(to-1)+' · '+count+(count===1?' contribution':' contributions');
  bars.appendChild(bar);
 }
 for(const i of [0,data.shared.length-1]){
  const label=document.createElement('time');
  label.textContent=dateAt(i);
  range.appendChild(label);
 }
 $('history').append(bars,range);
}
function renderYears(){
 const firstYear=Number(data.since.slice(0,4));
 const max=Math.max(1,...data.annual);
 for(const [index,n] of data.annual.entries()){
  const year=firstYear+index;
  const column=document.createElement('div');
  const amount=document.createElement('span'),bar=document.createElement('i'),label=document.createElement('span');
  amount.textContent=n.toLocaleString('en-US');
  bar.style.height=(n?Math.max(2,30*n/max):0)+'px';
  label.textContent=year;
  column.title=year+' · '+amount.textContent+(n===1?' contribution':' contributions');
  column.append(amount,bar,label);
  $('history').appendChild(column);
 }
}
function update(s){
 if(s.weather.current.time>live.current.time){live=s.weather;weather()}
 if(stamp===s.updated)return;
 if(data&&selection===data.end)selection='';
 data=s.activity;stamp=s.updated;
 renderActivity();
 $('stamp').textContent='GitHub · '+stamp.slice(0,10).split('-').reverse().join('.')+' '+niceTime(stamp);
 if(s.weather.current.time>=live.current.time)live=s.weather;
 buildGrid();weather();
}
for(const color of colors){const square=document.createElement('i');square.style.background=color;const key=document.querySelector('.key');key.insertBefore(square,key.lastElementChild)}
new ResizeObserver(()=>{if(data&&($('heatmap').getBoundingClientRect().width<480)!==compact)buildGrid()}).observe($('heatmap'));
async function syncStats(){
  if(!/^https?:$/.test(location.protocol))return;
  try{
    const res=await fetch('./snapshot.json',{cache:'no-store',signal:AbortSignal.timeout(12000)});
    if(!res.ok)return;
    const next=await res.json();
    if(next.updated>stamp)update(next);
  }catch{}
}
async function syncWeather(){
 if(Date.now()-lastRefresh<60000)return;
 lastRefresh=Date.now();
 try{
  const w=await fetch(weatherUrl,{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)}).then(r=>r.json());
  if(w.current.time>=live.current.time&&w.daily?.sunrise?.length){live=w;weather()}
 }catch{}
}
function tick(){
  clock();
  setTimeout(tick,1000-Date.now()%1000);
}
tick();update(snapshot);
setInterval(weather,30000);
setInterval(syncStats,300000);setInterval(syncWeather,900000);
if(weatherAge(istanbulTime(),live.current)>900000)syncWeather();
document.addEventListener('visibilitychange',()=>{if(!document.hidden){syncStats();syncWeather();clock();weather()}});

function greetPets(){
  const speech=$('speech');
  let timeout;
  function clear(){
    clearTimeout(timeout);
    speech.setAttribute('aria-hidden','true');
  }
  for(const id of ['mia','dobby']){
    const name=$(id+'Hint').textContent.trim();
    for(const target of [$(id),$(id+'Hint')]){
      let hovering=false;
      function show(){
        clearTimeout(timeout);
        speech.dataset.pet=id;
        speech.setAttribute('aria-label',name);
        speech.setAttribute('aria-hidden','false');
      }
      function hideAfter(ms){
        if(speech.dataset.pet!==id)return;
        clearTimeout(timeout);
        timeout=setTimeout(clear,ms);
      }
      target.addEventListener('pointerenter',e=>{
        if(e.pointerType!=='touch'){hovering=true;show()}
      });
      target.addEventListener('pointerleave',e=>{
        hovering=false;
        if(e.pointerType!=='touch')hideAfter(250);
      });
      target.addEventListener('focus',show);
      target.addEventListener('blur',()=>{if(!hovering)hideAfter(0)});
      target.addEventListener('click',()=>{show();if(!hovering)hideAfter(2600)});
    }
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape')clear()});
}
greetPets();
