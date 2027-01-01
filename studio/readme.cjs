'use strict';
// Render the same office as a script-free image for GitHub's Markdown renderer.
const {conditions}=require('./scene.js');
const roles=[
  ['Founder','Işık Blockchain'],
  ['Co-founder','Mezzala Games'],
  ['Founder','Dalkir Studio']
];
const cream='#fff2d4',gold='#ffd086',mint='#6de6cd',muted='#b1c2df',white='#edf4ff';
const number=n=>n.toLocaleString('en-US');
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function text(x,y,value,size=16,color=muted,anchor='start',display=false){
  const font=display?'Jersey 10':'Pixelify Sans';
  return `<text x="${x}" y="${y}" font-family="'${font}',monospace" font-size="${size}" text-anchor="${anchor}" fill="${color}">${escape(value)}</text>`;
}
function frame(x,y,w,h,fill='#101a2d',stroke='#415878'){
  return `<path transform="translate(${x} ${y})" stroke="${stroke}" stroke-width="2" fill="${fill}"
    d="M9 0H${w-9}v4h5v5h4V${h-9}h-4v5h-5v4H9v-4H4v-5H0V9h4V4h5Z"/>`;
}
function heading(x,y,label){
  return text(x,y,'>',26,gold,'start',true)+text(x+18,y,label,26,mint,'start',true);
}
function activityPanel(a,w){
  const privateIncluded=a.ownedRepos>a.publicRepos;
  const stats=[
    [a.contributions,'contributions',18],[a.active,'active days',w*.40],
    [a.ownedRepos,privateIncluded?'owned repos':'public repos',w-124]
  ];
  let html=heading(18,34,'GitHub Activity')+text(w-18,33,'All time',16,gold,'end');
  for(const [count,label,x] of stats){
    html+=text(x,79,number(count),38,cream,'start',true)+text(x,100,label,15);
  }
  const peak=Math.max(...a.annual,1),step=(w-34)/a.annual.length;
  a.annual.forEach((count,index)=>{
    const x=17+step*index,mid=x+step/2,h=count?Math.max(2,38*count/peak):0;
    html+=text(mid,164-h,number(count),20,cream,'middle',true);
    html+=`<rect x="${x+3}" y="${170-h}" width="${step-6}" height="${h}" fill="${mint}"/>`;
    html+=text(mid,189,Number(a.since.slice(0,4))+index,14,muted,'middle');
  });
  return html+text(18,215,privateIncluded?'Yearly contributions · Public & private':'Yearly contributions · Shared activity',15);
}
function aboutPanel(){
  let html=heading(18,34,'About')+text(18,79,'Mert Ali Dalkır',36,cream,'start',true);
  roles.forEach(([role,company],i)=>{
    const y=117+32*i;
    html+=`<rect x="19" y="${y-10}" width="7" height="7" fill="${gold}"/>`;
    html+=`<text x="37" y="${y}" font-size="18" font-family="'Pixelify Sans',monospace" fill="${muted}">${role} of <tspan fill="${white}" font-weight="600">${company}</tspan></text>`;
  });
  return html+text(18,215,'İstanbul, Türkiye',16,gold);
}
function calendarPanel(a,w,mobile){
  const commits=a.kind==='commits',total=a.shared.reduce((s,n)=>s+n,0);
  const dates=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const range=dates.format(Date.parse(a.start))+' – '+dates.format(Date.parse(a.end));
  let html=text(18,34,number(a.total)+(commits?' commits':' contributions')+' in the last 365 days',mobile?24:27,cream,'start',true);
  if(!mobile)html+=text(w-18,33,range,15,muted,'end');
  const activity=(commits?number(total)+' contributions · ':'')+a.shared.filter(n=>n>0).length+' active days';
  html+=text(18,59,activity,16,mint);
  const epoch=Date.parse(a.start),offset=new Date(epoch).getUTCDay();
  const left=mobile?17:56,top=mobile?113:101;
  const step=(w-left-16)/Math.ceil((offset+a.counts.length)/7);
  const size=step*.83;
  if(mobile)html+=text(18,80,range,14);
  else ['Mon','Wed','Fri'].forEach((d,i)=>{html+=text(16,top+step*(1.8+2*i),d,14)});
  let previous=-100;
  a.counts.forEach((n,i)=>{
    const d=new Date(epoch+i*86400000),x=left+Math.floor((offset+i)/7)*step;
    if((!i||d.getUTCDate()===1)&&x-previous>38&&x<w-39){
      html+=text(x,top-9,d.toLocaleString('en-US',{month:'short',timeZone:'UTC'}),14);
      previous=x;
    }
    const color=['#222b36','#0e4429','#006d32','#26a641','#39d353'][n===0?0:n<6?1:n<16?2:n<35?3:4];
    html+=`<rect x="${x.toFixed(2)}" y="${(top+d.getUTCDay()*step).toFixed(2)}" width="${size.toFixed(2)}" height="${size.toFixed(2)}" fill="${color}"${i===364?' stroke="#fff2d4" stroke-width="1.5"':''}/>`;
  });
  const foot=Math.ceil(top+step*7)+21;
  html+=text(18,foot,commits?'Public & private · Accessible default branches':'GitHub activity · Shared contributions',mobile?13:15);
  return {html,height:foot+17};
}
function profileSvg({card,activity,weather,updated,fonts},mobile){
  const w=mobile?440:900,inset=12,gap=10,inner=w-2*inset;
  const half=mobile?inner:(inner-gap)/2;
  const sceneY=mobile?74:55,sceneH=inner/2;
  const panelsY=sceneY+sceneH+gap,panelH=232;
  const calendar=calendarPanel(activity,inner,mobile);
  const calendarY=panelsY+(panelH+gap)*(mobile?2:1);
  const h=calendarY+calendar.height+inset;
  const panel=(x,y,width,height,content)=>frame(x,y,width,height)+`<g transform="translate(${x} ${y})">${content}</g>`;
  const sky=conditions(weather.current);
  const forecast='İstanbul · '+weather.current.temperature_2m.toLocaleString('tr-TR')+' °C · '+sky.label;
  let html=frame(1,1,w-2,h-2,'#1c2a44','#6280a9');
  html+=text(19,35,'>_',25,gold,'start',true)+text(52,35,'mertdlkr',26,cream,'start',true);
  if(!mobile)html+=text(139,34,'/ ReadMe.md',16);
  html+=text(mobile?19:w-185,mobile?61:34,forecast,16,muted,mobile?'start':'end');
  html+=frame(w-163,12,148,32,'#ffd086','#f8bd6a')+text(w-89,34,'Open studio  >',21,'#231a2a','middle',true);
  // Nest the original SVG directly, preserving its animation timeline and local references.
  html+=frame(inset-2,sceneY-2,inner+4,sceneH+4,'#080d1b','#080d1b');
  html+=card.replace('width="1774" height="887"',`x="${inset}" y="${sceneY}" width="${inner}" height="${sceneH}"`);
  html+=panel(inset,panelsY,half,panelH,activityPanel(activity,half));
  html+=panel(mobile?inset:inset+half+gap,mobile?panelsY+panelH+gap:panelsY,half,panelH,aboutPanel());
  html+=panel(inset,calendarY,inner,calendar.height,calendar.html);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<title>Mert Ali Dalkır · GitHub activity · ${updated.slice(0,10)}</title>
<style><![CDATA[${fonts}]]></style>${html}</svg>`;
}
module.exports={profileSvg,roles};
