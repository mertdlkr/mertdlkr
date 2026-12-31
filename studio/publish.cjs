'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {istanbulTime,interior,conditions,outside,skyColors}=require('./scene.js');
const tmp=process.env.RUNNER_TEMP || '.';
const out=process.argv[2] || '_site';
const source=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const base64=file=>fs.readFileSync(path.join(__dirname,file),'base64');
const read=file=>fs.readFileSync(path.join(tmp,file),'utf8');
fs.mkdirSync(out,{recursive:true});
const write=(name,value)=>fs.writeFileSync(path.join(out,name),value);
const activity=JSON.parse(read('activity.json'));
const weather=JSON.parse(read('weather.json'));
const updated=istanbulTime();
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
// Bundle each face with its license. Latin Extended supplies İ, ğ and ş.
function font(family,file,weight,license){
  const rules=['','-ext'].map(suffix=>{
    const src=base64('fonts/'+file+suffix+'.woff2');
    const range=suffix?'unicode-range:U+0100-0130,U+0132-017F;':'';
    return `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${src}) format('woff2');font-weight:${weight};font-display:swap;${range}}`;
  });
  return '/* '+source('fonts/'+license+'-OFL.txt')+' */\n'+rules.join('\n');
}
const jersey=font('Jersey 10','jersey','400','jersey10');
const pixelify=font('Pixelify Sans','pixelify','400 700','pixelifysans');
const client=source('scene.js')+'\n'+source('studio.js');
function backdrop(images){
  return room.replace('<g id="officeArt"></g>',()=>'<g id="officeArt">'+images+'</g>');
}
const interactive=backdrop('<image width="1774" height="887" href="night.png"/>'+
  '<image id="day" width="1774" height="887" href="day.png"/>');
const html=template.replace('__DATA__',()=>snapshot)
  .replace('__FONTS__',()=>jersey+'\n'+pixelify)
  .replace('__SVG__',()=>interactive)
  .replace('__SCRIPT__',()=>client).replace('__URL__',read('weather-url.txt').trim())
  .replace('<figure role=',day?'<figure class="sun" role=':'<figure role=');
assert(!/__\w+__/.test(html));
write('index.html',html);
write('snapshot.json',snapshot);
for(const f of ['day.png','night.png','dobby.png'])fs.copyFileSync(path.join(__dirname,f),path.join(out,f));

// An independent, noninteractive image for embedding in Markdown.
const image=base64(day?'day.png':'night.png');
const [top,bottom]=skyColors(day);
const label='Mia the tabby and Dobby the Jack Russell in an Istanbul office overlooking the Bosphorus';
function bubble(name,x,y,delay,side=false){
  const outline=side?'H-76V56H-84V42H-96V22H-84V8H-76Z':'H10V76H-10V64H-76V56H-84V8H-76Z';
  return `<g opacity="0" transform="translate(${x} ${y})">
    <animate attributeName="opacity" values="0;0;1;1;0;0" begin="${delay}s" keyTimes="0;.16;.18;.37;.40;1" dur="16s" repeatCount="indefinite"/>
    <path fill="#ffefc5" stroke="#221627" stroke-width="5" d="M-76 0H76V8H84V56H76V64${outline}"/>
    <text text-anchor="middle" y="45" font-family="Jersey 10, monospace" font-size="45" fill="#312133">${name}</text>
  </g>`;
}
const names=bubble('Mia',300,368,0)+bubble('Dobby',544,769,8,true);
let card=backdrop('<image width="1774" height="887" href="data:image/png;base64,'+image+'"/>')
   .replace('href="dobby.png?v=sleep"',()=>'href="data:image/png;base64,'+base64('dobby.png')+'"')
   .replace('aria-hidden="true"','role="img" aria-label="'+label+'"')
   .replace('<defs>',()=>'<title>'+label+'</title><style><![CDATA['+jersey+']]></style><defs>')
   .replaceAll('var(--skyTop,#151c37)',top).replaceAll('var(--skyBottom,#304672)',bottom)
   .replace('<g id="weather"></g>',()=>'<g id="weather">'+outside(day,conditions(weather.current))+'</g>')
   .replace('</svg>',()=>names+'</svg>');
const seconds=(+updated.slice(11,13)*60+ +updated.slice(14,16))*60+ +updated.slice(17,19);
for(const [name,dur] of [['seconds',60],['minutes',3600],['hours',43200]]){
  const a=seconds%dur*360/dur;
  card=card.replace('id="'+name+'"/>',`id="${name}"><animateTransform attributeName="transform" type="rotate" from="${a}" to="${a+360}" dur="${dur}s" repeatCount="indefinite"/></path>`);
}
assert(!/<script\b|href="(?!#|data:)/i.test(card));
for(const id of ['miaBreath','dobbyBreath','miaDream','dobbyDream']){
  assert([html,card].every(output=>output.includes('id="'+id+'"')));
}
assert(card.includes('id="steam"><g')&&card.includes('id="fans"><g'));
write('office.svg',card);
