'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {istanbulTime,interior,conditions,outside,skyColors}=require('./scene.js');
const {profileSvg,roles}=require('./readme.cjs');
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
assert.deepEqual(Object.keys(activity).sort(),['active','annual','contributions','counts','end','kind','ownedRepos','publicRepos','shared','since','start','total']);
assert(['commits','contributions'].includes(activity.kind));
assert.equal(activity.counts.length,365);
assert.match(activity.since,/^\d{4}-\d{2}-\d{2}$/);
assert.equal(activity.annual.length,Number(activity.end.slice(0,4))-Number(activity.since.slice(0,4))+1);
assert.equal(activity.annual.reduce((a,b)=>a+b,0),activity.contributions);
assert(activity.active<=(Date.parse(activity.end)-Date.parse(activity.since))/86400000+1);
assert(activity.ownedRepos>=activity.publicRepos);
assert.equal(activity.shared.length,365);
assert(activity.counts.concat(activity.annual,activity.shared,activity.active,activity.ownedRepos,activity.publicRepos).every(v=>Number.isSafeInteger(v)&&v>=0));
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
// The same stepped, illuminated sign is used for hover, touch and the SVG card.
function nameplate(name){
  const dog=name==='Dobby',w=dog?204:164;
  const heart=dog?'#3184ed':'#e04a68',shine=dog?'#acdeff':'#ffc1bd';
  const bottom=dog?'':'H99V84H93V91H85V84H79V78';
  const left=dog?'V50H4V44H-4V34H4V28H10':'';
  return `<svg class="tag-${name.toLowerCase()}" viewBox="-10 -5 ${w+16} 102" width="${w+16}" height="102" aria-hidden="true">
    <path fill="#ffe8a3" stroke="#301b27" stroke-width="5" d="M10 15H16V9H22V3H${w-12}V9H${w-6}V15H${w}V66H${w-6}V72H${w-12}V78${bottom}H22V72H16V66H10${left}V15Z"/>
    <path fill="#482a2b" d="M17 20H23V14H29V10H${w-18}V15H${w-12}V20H${w-7}V60H${w-12}V66H${w-18}V71H28V66H22V61H17Z"/>
    <path fill="#fff1c7" d="M24 24H30V18H${w-20}V24H${w-14}V56H${w-20}V63H30V56H24Z"/>
    <path fill="#fffcee" d="M30 18H${w-20}V23H30ZM24 24H29V34H24Z"/>
    <text x="${w/2-13}" y="54" text-anchor="middle" font-family="'Jersey 10',monospace" font-weight="400" font-size="49" textLength="${dog?100:60}" lengthAdjust="spacingAndGlyphs" fill="#321f2c">${name}</text>
    <g transform="translate(${w-57} 27) scale(3)">
     <g class="pet-heart">
      <path fill="${heart}" d="M1 0H4V1H5V2H6V1H7V0H10V1H11V4H10V5H9V6H8V7H7V8H6V9H5V8H4V7H3V6H2V5H1V4H0V1H1Z"/>
      <path fill="${shine}" d="M2 1H4V2H3V3H2Z"/>
     </g>
    </g>
  </svg>`;
}
const html=template.replace('__DATA__',()=>snapshot)
  .replace('__ROLES__',()=>roles.map(([role,company])=>`<li>${role} of <strong>${company}</strong></li>`).join('\n'))
  .replace('__FONTS__',()=>jersey+'\n'+pixelify)
  .replace('__SVG__',()=>interactive)
  .replace('__TAGS__',()=>nameplate('Mia')+nameplate('Dobby'))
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
function bubble(name,x,y,delay){
  return `<g opacity="0" transform="translate(${x} ${y})">
    <animate attributeName="opacity" values="0;0;1;1;0;0" begin="${delay}s" keyTimes="0;.16;.18;.37;.40;1" dur="16s" repeatCount="indefinite"/>
    ${nameplate(name)}
  </g>`;
}
const names=bubble('Mia',205,347,0)+bubble('Dobby',454,747,8);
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
for(const mobile of [false,true]){
  const profile=profileSvg({card,activity,weather,updated,fonts:pixelify},mobile);
  assert(!/<script\b|href="(?!#|data:)/i.test(profile));
  write(mobile?'profile-mobile.svg':'profile.svg',profile);
}
