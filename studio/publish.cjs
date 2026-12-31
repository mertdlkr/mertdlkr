'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {interior,conditions,outside,skyColors}=require('./scene.js');
const tmp=process.env.RUNNER_TEMP || '.';
const out=process.argv[2] || '_site';
const source=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const read=file=>fs.readFileSync(path.join(tmp,file),'utf8');
fs.mkdirSync(out,{recursive:true});
const write=(name,value)=>fs.writeFileSync(path.join(out,name),value);
const activity=JSON.parse(read('activity.json'));
const weather=JSON.parse(read('weather.json'));
const updated=new Date(Date.now()+10800000).toISOString().slice(0,19)+'+03:00';
const snapshot=JSON.stringify({activity,weather,updated}).replaceAll('<','\\u003c');
assert.deepEqual(Object.keys(activity).sort(),['active','contributions','counts','end','kind','publicRepos','shared','start','total','weekly']);
assert(['commits','contributions'].includes(activity.kind));
assert.equal(activity.counts.length,365);
assert.equal(activity.weekly.length,25);
assert.equal(activity.shared.length,365);
assert(activity.counts.concat(activity.weekly,activity.shared).every(v=>Number.isSafeInteger(v)&&v>=0));
assert.equal(activity.counts.reduce((a,b)=>a+b,0),activity.total);
assert(!/github_pat_|gh[pousr]_|[0-9a-f]{40}|[\w-]+\/[\w-]+/.test(snapshot));
const calendar=weather.daily;
const k=Math.max(0,calendar.time.indexOf(updated.slice(0,10)));
const minute=updated.slice(11,16);
const day=minute>=calendar.sunrise[k].slice(11,16)&&minute<calendar.sunset[k].slice(11,16);
let room=source('room.svg');
for(const [id,contents] of Object.entries(interior())){
  room=room.replace(new RegExp('(<g id="'+id+'"[^>]*>)</g>'),'$1'+contents+'</g>');
}
const template=source('template.html');
const client=source('scene.js')+'\n'+source('studio.js');
const html=template.replace('__DATA__',()=>snapshot)
  .replace('__SVG__',()=>room)
  .replace('__NIGHT__','night.png').replace('__DAY__','day.png')
  .replace('__SCRIPT__',()=>client).replace('__URL__',read('weather-url.txt').trim())
  .replace('<figure role=',day?'<figure class="sun" role=':'<figure role=');
assert(!/__\w+__/.test(html));
write('index.html',html);
write('snapshot.json',snapshot);
for(const f of ['day.png','night.png'])fs.copyFileSync(path.join(__dirname,f),path.join(out,f));

// An independent, noninteractive image for embedding in Markdown.
const image=fs.readFileSync(path.join(__dirname,day?'day.png':'night.png')).toString('base64');
const [top,bottom]=skyColors(day);
const label='Mia the tabby in an Istanbul office overlooking the Bosphorus';
const bubble=`<g opacity="0" transform="translate(327 367)">
  <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.22;.24;.42;.45;1" dur="16s" repeatCount="indefinite"/>
  <path fill="#ffefc5" stroke="#221627" stroke-width="5" d="M0 0h242v66H50L28 86V66H0Z"/>
  <text x="18" y="44" font-family="monospace" font-size="35" font-weight="bold" fill="#312133">Mia: Miyav!</text>
 </g>`;
let card=room.replace('aria-hidden="true"','role="img" aria-label="'+label+'"')
   .replace('<defs>',()=>'<title>'+label+'</title><image width="1774" height="887" href="data:image/png;base64,'+image+'"/><defs>')
   .replaceAll('var(--skyTop,#151c37)',top).replaceAll('var(--skyBottom,#304672)',bottom)
   .replace('<g id="weather"></g>',()=>'<g id="weather">'+outside(day,conditions(weather.current))+'</g>')
   .replace('</svg>',bubble+'</svg>');
const seconds=(+updated.slice(11,13)*60+ +updated.slice(14,16))*60+ +updated.slice(17,19);
for(const [name,dur] of [['seconds',60],['minutes',3600],['hours',43200]]){
  const a=seconds%dur*360/dur;
  card=card.replace('id="'+name+'"/>',`id="${name}"><animateTransform attributeName="transform" type="rotate" from="${a}" to="${a+360}" dur="${dur}s" repeatCount="indefinite"/></path>`);
}
assert(!/<script\b|href="https?:/i.test(card));
assert(card.includes('id="steam"><g')&&card.includes('id="fans"><g'));
write('office.svg',card);
