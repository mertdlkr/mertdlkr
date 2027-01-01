// One Istanbul clock for the live room, the weather and the Pages snapshot.
const istanbulFormatter=new Intl.DateTimeFormat('en-GB',{
  timeZone:'Europe/Istanbul',hourCycle:'h23',timeZoneName:'longOffset',
  year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'
});
function istanbulTime(date=new Date()){
  const parts=istanbulFormatter.formatToParts(date);
  const {year,month,day,hour,minute,second,timeZoneName}=Object.fromEntries(parts.map(p=>[p.type,p.value]));
  return year+'-'+month+'-'+day+'T'+hour+':'+minute+':'+second+(timeZoneName.slice(3)||'+00:00');
}

// Share the same declarative animation between GitHub's SVG image and the interactive room.
// All elements are local. No scripts or external resources are required in the SVG.
function svg(parent,tag,attrs){
  const children=[];
  parent.push({tag,attrs,children});
  return children;
}
function markup(nodes){
  return nodes.map(({tag,attrs,children})=>{
    const params=Object.entries(attrs).map(([k,v])=>k+'="'+String(v).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')+'"').join(' ');
    return '<'+tag+' '+params+'>'+markup(children)+'</'+tag+'>';
  }).join('');
}
const anim=(e,attributeName,values,dur,begin=0,extras={})=>svg(e,'animate',{attributeName,values,dur:dur+'s',begin:begin+'s',repeatCount:'indefinite',...extras});
const move=(e,type,from,to,dur,begin=0)=>svg(e,'animateTransform',{attributeName:'transform',type,from,to,dur:dur+'s',begin:begin+'s',repeatCount:'indefinite'});
// Each burst has its own flight time. The rest of its cycle is silent.
function dreamBurst(parent,cycle,at,flight,color,drift,sizes){
  const group=svg(parent,'g',{fill:color});
  const times=(...fractions)=>[0,...fractions.map(f=>(f*flight/cycle).toFixed(5)),1].join(';');
  sizes.forEach((size,i)=>{
    // Start on the previous loop so a burst can already be in flight on load.
    const begin=at+i*.94-cycle;
    const z=svg(group,'g',{opacity:0});
    anim(z,'opacity','0;1;1;0;0',cycle,begin,{keyTimes:times(.14,.72,1)});
    const motion={attributeName:'transform',dur:cycle+'s',begin:begin+'s',repeatCount:'indefinite'};
    svg(z,'animateTransform',{...motion,type:'translate',keyTimes:times(.5,1),
      values:'0 0;'+drift+';0 0'});
    const glyph=svg(z,'use',{href:sizes.length===2?'#littleZ':'#sleepZ'});
    svg(glyph,'animateTransform',{...motion,type:'scale',keyTimes:times(1),
      values:(size*.65)+';'+(size*1.25)+';'+(size*1.25)});
  });
}
function sleepingPet(parent,id,art,x,y,lift,period,phase,cycle,starts){
  const breath=svg(parent,'g',{id:id+'Breath',mask:'url(#'+id+'Back)'});
  svg(breath,'use',{href:'#'+art});
  // A short inhale, longer exhale and a quiet pause between breaths.
  svg(breath,'animateTransform',{
    attributeName:'transform',type:'translate',values:'0 0;0 -'+lift+';0 0;0 0',
    keyTimes:'0;.38;.89;1',calcMode:'spline',keySplines:'.4 0 .5 1;.4 0 .55 1;0 0 1 1',
    dur:period+'s',begin:-phase+'s',repeatCount:'indefinite'
  });
  const trail=svg(parent,'g',{id:id+'Dream',transform:'translate('+x+' '+y+')'});
  dreamBurst(trail,cycle,starts[0],3.3,'#fff2c8','30 -50;60 -100',[1.1,.95,.8]);
  dreamBurst(trail,cycle,starts[1],2.8,'#a9f7e3','30 -38;42 -84',[1.15,1]);
  dreamBurst(trail,cycle,starts[2],3.1,'#e0d4ff','7 -38;33 -81',[1.15]);
}
function interior(){
  const rack=[],fans=[],steam=[],water=[],sleep=[];
  sleepingPet(sleep,'mia','officeArt',394,462,5,3.8,.45,23,[-2.2,6,14.8]);
  sleepingPet(sleep,'dobby','dogArt',398,747,6,4.6,2.25,26,[10,-1.6,19.6]);
  [369,400,430,504,547,580,614,645].forEach((y,i)=>{
    for(let j=0;j<3;j++){
      const x=[1626,1637,1717][j]+(i%3===2&&j===1?11:0);
      const led=svg(rack,'g',{fill:j===2?'#f6da43':'#b5ff4a'});
      svg(led,'circle',{cx:x,cy:y,r:8,opacity:.9,filter:'url(#glow)'});
      svg(led,'rect',{x:x-4,y:y-3,width:8,height:6});
      anim(led,'opacity','1;.1;.05;.1;.9;.15;.12;.05;.1;.18',1.1+(i*3+j)%8*.23,-(i+j)*.37,{calcMode:'discrete'});
    }
  });
  for(const cy of [403,468]){
    const blades=svg(fans,'g',{opacity:'.44'});
    for(let k=0;k<6;k++)svg(blades,'path',{fill:'#086371',transform:'rotate('+(60*k)+' 1442 '+cy+')',d:'M1442 '+(cy-10)+' q-4-9 4-14l7 3q-8 1-11 11Z'});
    move(blades,'rotate','0 1442 '+cy,'360 1442 '+cy,cy===403?2.4:2.75);
  }
  for(let i=0;i<4;i++){
    const plume=svg(steam,'g',{fill:'none','stroke-linecap':'square'});
    const x=1178+i*8;
    const d='M'+x+' 487q-7-10 1-20t-1-20q-11-10 1-20t-1-20q-7-7 0-15';
    for(const [width,color,alpha] of [[9,'#fff6de',.10],[4.8,'#fff8e9',.8]]){
      const p=svg(plume,'path',{d,stroke:color,'stroke-width':width,opacity:alpha,pathLength:100,'stroke-dasharray':'31 112'});
      anim(p,'stroke-dashoffset','31;-104',4.4,-1.1*i);
    }
    anim(plume,'opacity','0;.8;.58;.32;0',4.4,-1.1*i);
    move(plume,'translate','0 0',(i%2?12:-8)+' -2',4.4,-1.1*i);
  }
  [[206,453],[258,445],[185,403],[445,413],[352,427],[436,466],[459,419],[369,383],[392,406],[288,388],[155,384],[106,412],[478,431],[217,447],[170,452],[394,396]].forEach(([x,y],i)=>{
    const glint=svg(water,'path',{d:'M'+x+' '+y+'h'+(4+i%4*4)});
    anim(glint,'opacity','0;.95;.12;.34;0;0',1.95+i%5*.47,-.42*i);
    move(glint,'translate','-3 0','9 1',1.95+i%5*.47,-.42*i);
  });
  return Object.fromEntries(Object.entries({rack,fans,steam,water,sleep}).map(([id,children])=>[id,markup(children)]));
}

function conditions(c,mode=0){
  const code=[c.weather_code,0,0,63,73][mode];
  const snow=[71,73,75,77,85,86].includes(code);
  const storm=code>=95,rain=!snow&&code>=51,fog=code===45||code===48;
  const cover=mode===0?Math.max(c.cloud_cover||0,code===3?90:0):mode>=3?100:0;
  const cloudy=cover>=75||rain||snow||fog;
  const label=storm?'Gök gürültülü':snow?'Karlı':rain?'Yağmurlu':fog?'Sisli':cloudy?'Kapalı':cover>23?'Parçalı bulutlu':'Açık';
  return {rain,snow,storm,fog,cover,cloudy,label};
}
function outside(day,{rain,snow,storm,fog,cover,cloudy}){
  const sky=[];
  let seed=14641;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const block=(x,y,w,h,fill,opacity)=>svg(sky,'rect',{x,y,width:w,height:h,fill,opacity});
  if(cloudy){
    block(0,0,559,237,'url(#overcast)',1);
    block(0,0,559,512,day?'#425874':'#344868',day ? .23 : .13);
  }
  if(cover>15){
    // Layered banks of pixel clouds, confined to the glass.
    for(let k=0;k<3;k++){
      const layer=svg(sky,'g',{opacity:cloudy ? .84 : .76});
      const colors=day?['#a7bace','#bbcddd','#e6ebf0']:['#1b2849','#27395f','#42557b'];
      const base=[3,63,118][k],step=620;
      const n=cloudy?5:cover>45?3:2;
      for(let j=0;j<n;j++){
        const x=Math.round(j*step/n+rand()*60),y=Math.round(base+rand()*30);
        const scale=cloudy ? .95+rand()*.72 : .37+rand()*.45;
        for(const offset of [-step*2,-step,0,step]){
          const group=svg(layer,'g',{transform:'translate('+(x+offset)+' '+y+') scale('+scale+')'});
          svg(group,'path',{fill:colors[k],d:'M0 26h18V15h18V7h34V0h42v8h13v9h32v5h19v8h26v7H0Z'});
          svg(group,'path',{fill:colors[k],d:'M-17 37h109v5H-17ZM24 47h46v3H24Zm78-10h67v6h-67Z',opacity:.67});
          svg(group,'path',{fill:day?'#fffef1':'#6d7ea8',opacity:.32,d:'M0 34h70v4H0Zm96-3h54v4H96Z'});
        }
      }
      move(layer,'translate','0 0','620 0',[132,95,69][k],-32);
    }
  }
  if(fog)block(0,0,559,512,'#a3b1ca',.42);
  if(rain||snow){
    const particles=svg(sky,'g',{});
    for(let n=0;n<(snow?128:170);n++){
      const x=Math.floor(rand()*645),size=2+rand()*4,speed=snow?5+rand()*7:.63+rand()*.86;
      const p=svg(particles,'path',{d:'M'+x+' -29'+(snow?'h'+size:'l-5 '+Math.floor(8+size*3)),stroke:snow?'#ffffff':'#bfdcff','stroke-width':snow?size:1.7,opacity:.40+rand()*.58});
      move(p,'translate','0 0',snow?'-56 550':'-85 550',speed,-speed*rand());
    }
  }
  if(storm)anim(block(0,0,559,512,'#d0ebff',0),'opacity','0;0;.26;.05;0;0',12,0,{keyTimes:'0;.68;.694;.733;.79;1'});
  return markup(sky);
}
function skyColors(day){
  return day?['#86a7c6','#d1dae5']:['#111934','#334878'];
}
if(typeof module!=='undefined')module.exports={istanbulTime,interior,conditions,outside,skyColors};
